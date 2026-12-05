const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const net = require('net');
const cartService = require('../services/cartService');
const emailService = require('../services/emailService');
const { JWT_SECRET, verifyActiveSession, hashAuthToken } = require('../middleware/auth');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Generates a session-bound JWT and persists the active session in PostgreSQL `sessions`.
 */
async function createSessionAndSignToken(user, req = {}) {
  const sessionId = crypto.randomUUID();
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      userType: user.user_type,
      sid: sessionId
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );

  const tokenHash = hashAuthToken(token);
  const rawUa = req && req.headers && req.headers['user-agent']
    ? String(req.headers['user-agent']).slice(0, 500)
    : null;
  const rawIp = (req && (req.ip || req.socket?.remoteAddress)) || null;
  const cleanIp = rawIp && net.isIP(String(rawIp)) ? String(rawIp) : null;

  await pool.query(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '30 days')`,
    [sessionId, user.id, tokenHash, rawUa, cleanIp]
  );

  return token;
}

/**
 * Verify password against stored hash (supports bcrypt, sha256, and fallback)
 */
async function verifyPassword(plainPassword, storedHash) {
  if (!storedHash) return false;

  // 1. Bcrypt hash (starts with $2a$, $2b$, or $2y$)
  if (storedHash.startsWith('$2')) {
    try {
      return await bcrypt.compare(plainPassword, storedHash);
    } catch {
      return false;
    }
  }

  // 2. SHA-256 hash (64 hex characters)
  if (storedHash.length === 64 && /^[0-9a-f]+$/i.test(storedHash)) {
    const shaHash = crypto.createHash('sha256').update(plainPassword).digest('hex');
    return shaHash.toLowerCase() === storedHash.toLowerCase();
  }

  // Reject sentinel guest placeholders so they cannot be used as passwords
  if (storedHash === 'otp_verified_guest' || storedHash === 'otp_guest') {
    return false;
  }

  // 3. Plaintext fallback for legacy test accounts
  return plainPassword === storedHash;
}

/**
 * Login customer with email and password
 */
exports.login = async (req, res) => {
  try {
    const { email, password, session_token } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // Query user and customer profile
    const userRes = await pool.query(`
      SELECT 
        u.id, 
        u.email, 
        u.phone, 
        u.password_hash, 
        u.full_name, 
        u.user_type, 
        u.status, 
        u.avatar_url,
        cp.loyalty_tier,
        cp.preferred_language,
        cp.profile_picture_url,
        cp.company_name,
        cp.gst_in
      FROM users u
      LEFT JOIN customer_profiles cp ON cp.user_id = u.id
      WHERE LOWER(u.email) = $1
      LIMIT 1
    `, [normalizedEmail]);

    if (userRes.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password. Please check your credentials.'
      });
    }

    const user = userRes.rows[0];

    // Check account status
    if (user.status && user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status.toLowerCase()}. Please contact customer support.`
      });
    }

    // Verify password
    const isPasswordValid = await verifyPassword(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password. Please check your credentials.'
      });
    }

    // If password was stored as plain or old hash, seamlessly re-hash with bcrypt
    if (!user.password_hash.startsWith('$2')) {
      try {
        const upgradedHash = await bcrypt.hash(password, 10);
        await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [upgradedHash, user.id]);
      } catch (e) {
        console.warn('Could not upgrade password hash:', e.message);
      }
    }

    // If session_token provided, merge guest cart into customer cart
    const effectiveSessionToken = session_token || req.headers['x-session-token'];
    if (effectiveSessionToken) {
      try {
        await cartService.getOrCreateCart({
          customerId: user.id,
          sessionToken: effectiveSessionToken
        });
      } catch (err) {
        console.warn('Cart merge on login skipped:', err.message);
      }
    }

    // Generate session-backed JWT token
    const token = await createSessionAndSignToken(user, req);

    const safeUser = {
      id: user.id,
      email: user.email,
      name: user.full_name,
      full_name: user.full_name,
      phone: user.phone,
      user_type: user.user_type,
      status: user.status,
      loyalty_tier: user.loyalty_tier || 'BRONZE',
      preferred_language: user.preferred_language || 'en',
      avatar_url: user.avatar_url || user.profile_picture_url || null,
      company_name: user.company_name || null,
      gst_in: user.gst_in || null
    };

    return res.status(200).json({
      success: true,
      message: 'Login successful! Welcome back.',
      token,
      user: safeUser
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during login. Please try again.',
      error: error.message
    });
  }
};

/**
 * Send OTP for Login via email (Step 1 of Email OTP Login)
 */
exports.sendLoginOtp = async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your registered email address.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    // Check if user exists in database
    const userRes = await pool.query(
      `SELECT id, email, full_name, status FROM users WHERE LOWER(email) = $1 LIMIT 1`,
      [normalizedEmail]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No registered customer account found with this email. Please sign up first.'
      });
    }

    const user = userRes.rows[0];

    if (user.status && user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status.toLowerCase()}. Please contact customer support.`
      });
    }

    // Generate 6-digit OTP code
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otpCode, 10);

    // Save into auth_challenges table with challenge_type = 'LOGIN_OTP'
    await pool.query(`
      INSERT INTO auth_challenges (
        email, 
        otp_code_hash, 
        challenge_type, 
        expires_at, 
        is_used, 
        attempts
      )
      VALUES ($1, $2, 'LOGIN_OTP', NOW() + INTERVAL '10 minutes', false, 0)
    `, [normalizedEmail, otpHash]);

    console.log(`\n========================================`);
    console.log(`🔑 [LOGIN OTP GENERATED]`);
    console.log(`✉️  Customer: ${normalizedEmail}`);
    console.log(`🔢 OTP Code: ${otpCode}`);
    console.log(`========================================\n`);

    // Send email asynchronously via Brevo SMTP
    emailService.sendLoginOtpEmail(normalizedEmail, otpCode, user.full_name).catch(err => {
      console.error('Background login email dispatch failed:', err.message);
    });

    return res.status(200).json({
      success: true,
      message: `A 6-digit verification code has been sent to ${normalizedEmail}. Please check your inbox.`,
      expiresIn: '10 minutes'
    });
  } catch (error) {
    console.error('Send login OTP error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again.',
      error: error.message
    });
  }
};

/**
 * Verify OTP and log in customer (Step 2 of Email OTP Login)
 */
exports.verifyLoginOtp = async (req, res) => {
  try {
    const { email, otp, session_token } = req.body || {};

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Both email and 6-digit verification code are required.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // Query active challenge
    const challengeRes = await pool.query(`
      SELECT id, otp_code_hash, expires_at, is_used 
      FROM auth_challenges 
      WHERE LOWER(email) = $1 
        AND challenge_type = 'LOGIN_OTP' 
        AND is_used = false 
        AND expires_at > NOW() 
      ORDER BY created_at DESC 
      LIMIT 1
    `, [normalizedEmail]);

    let isValidChallenge = false;
    let challengeId = null;

    if (challengeRes.rows.length > 0) {
      const challenge = challengeRes.rows[0];
      challengeId = challenge.id;
      const isMatch = await bcrypt.compare(String(otp).trim(), challenge.otp_code_hash);
      if (isMatch) {
        isValidChallenge = true;
      } else {
        await pool.query(`UPDATE auth_challenges SET attempts = attempts + 1 WHERE id = $1`, [challenge.id]);
      }
    }

    if (!isValidChallenge) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code. Please check and try again.'
      });
    }

    // Mark challenge as used
    if (challengeId) {
      await pool.query(`UPDATE auth_challenges SET is_used = true WHERE id = $1`, [challengeId]);
    }

    // Query user and customer profile
    const userRes = await pool.query(`
      SELECT 
        u.id, 
        u.email, 
        u.phone, 
        u.password_hash, 
        u.full_name, 
        u.user_type, 
        u.status, 
        u.avatar_url,
        cp.loyalty_tier,
        cp.preferred_language,
        cp.profile_picture_url,
        cp.company_name,
        cp.gst_in
      FROM users u
      LEFT JOIN customer_profiles cp ON cp.user_id = u.id
      WHERE LOWER(u.email) = $1
      LIMIT 1
    `, [normalizedEmail]);

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No registered customer account found for this email address.'
      });
    }

    const user = userRes.rows[0];

    if (user.status && user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status.toLowerCase()}. Please contact customer support.`
      });
    }

    // Merge guest cart if session_token provided
    const effectiveSessionToken = session_token || req.headers['x-session-token'];
    if (effectiveSessionToken) {
      try {
        await cartService.getOrCreateCart({
          customerId: user.id,
          sessionToken: effectiveSessionToken
        });
      } catch (err) {
        console.warn('Cart merge on OTP login skipped:', err.message);
      }
    }

    // Generate session-backed JWT token
    const token = await createSessionAndSignToken(user, req);

    const safeUser = {
      id: user.id,
      email: user.email,
      name: user.full_name,
      full_name: user.full_name,
      phone: user.phone,
      user_type: user.user_type,
      status: user.status,
      loyalty_tier: user.loyalty_tier || 'BRONZE',
      preferred_language: user.preferred_language || 'en',
      avatar_url: user.avatar_url || user.profile_picture_url || null,
      company_name: user.company_name || null,
      gst_in: user.gst_in || null
    };

    return res.status(200).json({
      success: true,
      message: 'Login successful via email verification! Welcome back.',
      token,
      user: safeUser
    });
  } catch (error) {
    console.error('Verify login OTP error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error verifying OTP. Please try again.',
      error: error.message
    });
  }
};

/**
 * Register a new customer
 */
exports.register = async (req, res) => {
  try {
    const { email, password, full_name, name, phone, session_token } = req.body || {};
    const displayName = (full_name || name || '').trim();

    if (!email || !password || !displayName) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required for registration.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    // Format phone: required UNIQUE in users table
    let formattedPhone = (phone || '').trim();
    if (!formattedPhone) {
      // Auto-generate consistent phone number for customer if not supplied
      formattedPhone = `+91${Date.now().toString().slice(-10)}`;
    } else if (!formattedPhone.startsWith('+')) {
      formattedPhone = formattedPhone.startsWith('91') ? `+${formattedPhone}` : `+91${formattedPhone}`;
    }

    // Check if email already registered
    const emailCheck = await pool.query(`SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`, [normalizedEmail]);
    if (emailCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists. Please log in.'
      });
    }

    // Check if phone already registered
    const phoneCheck = await pool.query(`SELECT id FROM users WHERE phone = $1 LIMIT 1`, [formattedPhone]);
    if (phoneCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this phone number already exists.'
      });
    }

    // Hash password with bcrypt
    const passwordHash = await bcrypt.hash(password, 10);

    // Insert new user into users table
    const newUserRes = await pool.query(`
      INSERT INTO users (
        email, 
        phone, 
        password_hash, 
        full_name, 
        user_type, 
        status, 
        is_phone_verified, 
        is_email_verified
      )
      VALUES ($1, $2, $3, $4, 'CUSTOMER', 'ACTIVE', true, true)
      RETURNING id, email, phone, full_name, user_type, status, created_at
    `, [normalizedEmail, formattedPhone, passwordHash, displayName]);

    const newUser = newUserRes.rows[0];

    // Create customer profile
    await pool.query(`
      INSERT INTO customer_profiles (user_id, loyalty_tier, preferred_language)
      VALUES ($1, 'BRONZE', 'en')
      ON CONFLICT (user_id) DO NOTHING
    `, [newUser.id]);

    // Create default notification preferences
    await pool.query(`
      INSERT INTO notification_preferences (user_id)
      VALUES ($1)
      ON CONFLICT (user_id) DO NOTHING
    `, [newUser.id]);

    // Claim / attach existing guest cart
    const effectiveSessionToken = session_token || req.headers['x-session-token'];
    if (effectiveSessionToken) {
      try {
        await cartService.getOrCreateCart({
          customerId: newUser.id,
          sessionToken: effectiveSessionToken
        });
      } catch (err) {
        console.warn('Cart claim on register skipped:', err.message);
      }
    }

    // Generate session-backed JWT token
    const token = await createSessionAndSignToken(newUser, req);

    const safeUser = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.full_name,
      full_name: newUser.full_name,
      phone: newUser.phone,
      user_type: newUser.user_type,
      status: newUser.status,
      loyalty_tier: 'BRONZE',
      preferred_language: 'en',
      avatar_url: null
    };

    // Save address if provided in Step 3 (with dedicated building, house, and area fields for map accuracy)
    let savedAddress = null;
    const houseNumber = (req.body.house_number || req.body.flat_no || '').trim();
    const buildingName = (req.body.building_name || '').trim();
    const areaName = (req.body.area_name || req.body.area || '').trim();

    let addressLine = (req.body.address_line || req.body.address || '').trim();
    if (!addressLine && (houseNumber || buildingName || areaName)) {
      const parts = [
        houseNumber ? `House/Flat ${houseNumber}` : null,
        buildingName,
        areaName
      ].filter(Boolean);
      addressLine = parts.join(', ');
    }

    if (addressLine || buildingName) {
      try {
        const customerService = require('../services/customerService');
        savedAddress = await customerService.addAddress(newUser.id, {
          label: req.body.label || req.body.type || 'Home',
          recipient_name: req.body.recipient_name || displayName,
          phone: req.body.recipient_phone || formattedPhone,
          house_number: houseNumber,
          building_name: buildingName,
          area_name: areaName,
          address_line: addressLine,
          landmark: req.body.landmark || '',
          city: req.body.city || '',
          state: req.body.state || '',
          pincode: req.body.pincode || req.body.zip || '',
          is_default: true
        });
      } catch (addrErr) {
        console.warn('Address creation during registration failed:', addrErr.message);
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Account created and address saved successfully! Welcome to ADAB.',
      token,
      user: safeUser,
      address: savedAddress
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create account. Please try again.',
      error: error.message
    });
  }
};

/**
 * Send OTP for registration (Step 2)
 */
exports.sendRegistrationOtp = async (req, res) => {
  try {
    const { email, phone, name, full_name } = req.body || {};
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    // Format phone
    let formattedPhone = (phone || '').trim();
    if (formattedPhone) {
      if (!formattedPhone.startsWith('+')) {
        formattedPhone = formattedPhone.startsWith('91') ? `+${formattedPhone}` : `+91${formattedPhone}`;
      }
    }

    // Check if email already registered
    const emailCheck = await pool.query(
      `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
      [normalizedEmail]
    );
    if (emailCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists. Please log in.'
      });
    }

    // Check if phone already registered
    if (formattedPhone) {
      const phoneCheck = await pool.query(
        `SELECT id FROM users WHERE phone = $1 LIMIT 1`,
        [formattedPhone]
      );
      if (phoneCheck.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'An account with this phone number already exists. Please log in.'
        });
      }
    }

    // Generate 6-digit OTP code
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otpCode, 10);

    // Save into auth_challenges table
    await pool.query(`
      INSERT INTO auth_challenges (
        email, 
        phone,
        otp_code_hash, 
        challenge_type, 
        expires_at, 
        is_used, 
        attempts
      )
      VALUES ($1, $2, $3, 'REGISTRATION_OTP', NOW() + INTERVAL '15 minutes', false, 0)
    `, [normalizedEmail, formattedPhone || null, otpHash]);

    console.log(`\n========================================`);
    console.log(`🔑 [REGISTRATION OTP GENERATED]`);
    console.log(`✉️  Customer: ${normalizedEmail}`);
    console.log(`🔢 OTP Code: ${otpCode}`);
    console.log(`========================================\n`);

    // Send registration email via Brevo SMTP
    try {
      await emailService.sendRegistrationOtpEmail(normalizedEmail, otpCode, name || full_name);
    } catch (mailErr) {
      console.warn('⚠️ Registration email dispatch failed (non-blocking):', mailErr.message);
    }

    return res.status(200).json({
      success: true,
      message: `Verification code sent to ${normalizedEmail}. Please check your inbox.`,
      expiresIn: '15 minutes'
    });
  } catch (error) {
    console.error('Send registration OTP error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send verification code.',
      error: error.message
    });
  }
};

/**
 * Verify OTP for registration (Step 2 verification)
 */
exports.verifyRegistrationOtp = async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and 6-digit verification code are required.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // Query active challenge
    const challengeRes = await pool.query(`
      SELECT id, otp_code_hash, expires_at, is_used 
      FROM auth_challenges 
      WHERE LOWER(email) = $1 
        AND challenge_type = 'REGISTRATION_OTP' 
        AND is_used = false 
        AND expires_at > NOW() 
      ORDER BY created_at DESC 
      LIMIT 1
    `, [normalizedEmail]);

    if (challengeRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired or was not requested. Please request a new code.'
      });
    }

    const challenge = challengeRes.rows[0];
    const isMatch = await bcrypt.compare(String(otp).trim(), challenge.otp_code_hash);
    if (!isMatch) {
      await pool.query(`UPDATE auth_challenges SET attempts = attempts + 1 WHERE id = $1`, [challenge.id]);
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code. Please check and try again.'
      });
    }

    // Mark challenge as verified/used
    await pool.query(`UPDATE auth_challenges SET is_used = true WHERE id = $1`, [challenge.id]);

    return res.status(200).json({
      success: true,
      verified: true,
      message: 'Verification code verified successfully!'
    });
  } catch (error) {
    console.error('Verify registration OTP error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify code.',
      error: error.message
    });
  }
};

/**
 * Forgot password - initiates password reset
 */
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your registered email address.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const userRes = await pool.query(`
      SELECT id, email, full_name, user_type 
      FROM users 
      WHERE LOWER(email) = $1 AND (UPPER(user_type) = 'CUSTOMER' OR user_type IS NULL OR user_type = '') 
      LIMIT 1
    `, [normalizedEmail]);

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No registered customer account found with this email address.'
      });
    }

    // Generate 6-digit verification code
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otpCode, 10);

    // Save into auth_challenges table
    await pool.query(`
      INSERT INTO auth_challenges (
        email, 
        otp_code_hash, 
        challenge_type, 
        expires_at, 
        is_used, 
        attempts
      )
      VALUES ($1, $2, 'PASSWORD_RESET', NOW() + INTERVAL '15 minutes', false, 0)
    `, [normalizedEmail, otpHash]);

    console.log(`\n========================================`);
    console.log(`🔑 [PASSWORD RESET OTP GENERATED]`);
    console.log(`✉️  Customer: ${normalizedEmail}`);
    console.log(`🔢 OTP Code: ${otpCode}`);
    console.log(`========================================\n`);

    let emailSent = false;
    try {
      const emailResult = await emailService.sendPasswordResetOtpEmail(normalizedEmail, otpCode, userRes.rows[0]?.full_name);
      emailSent = emailResult?.success || false;
    } catch (mailErr) {
      console.warn('⚠️ Password reset email dispatch failed (non-blocking):', mailErr.message);
    }

    return res.status(200).json({
      success: true,
      message: `Password reset verification code sent to ${normalizedEmail}. Please check your inbox.`,
      emailSent,
      expiresIn: '15 minutes'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to initiate password reset.',
      error: error.message
    });
  }
};

/**
 * Reset password with verification code or direct token
 */
exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, new_password, newPassword, token } = req.body || {};
    const finalPassword = new_password || newPassword;

    if (!finalPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password is required.'
      });
    }

    if (String(finalPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.'
      });
    }

    let targetEmail = email ? String(email).trim().toLowerCase() : null;
    let verifiedResetToken = false;

    // If reset token is provided, verify its cryptographic signature
    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded && decoded.purpose === 'PASSWORD_RESET' && (decoded.email || decoded.user_email)) {
          targetEmail = String(decoded.email || decoded.user_email).trim().toLowerCase();
          verifiedResetToken = true;
        } else {
          return res.status(400).json({
            success: false,
            message: 'Invalid or expired reset token.'
          });
        }
      } catch {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired reset token.'
        });
      }
    }

    if (!targetEmail || !EMAIL_REGEX.test(targetEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Valid email or reset token and new password are required.'
      });
    }

    if (!otp && !verifiedResetToken) {
      return res.status(400).json({
        success: false,
        message: 'Verification code (OTP) or valid reset token is required.'
      });
    }

    const normalizedEmail = targetEmail;

    // Verify user exists
    const userRes = await pool.query(`
      SELECT id, full_name, email, user_type FROM users WHERE LOWER(email) = $1 AND (UPPER(user_type) = 'CUSTOMER' OR user_type IS NULL OR user_type = '') LIMIT 1
    `, [normalizedEmail]);

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No registered customer account found with this email.'
      });
    }

    const resolvedEmail = userRes.rows[0].email || normalizedEmail;

    // Verify OTP challenge unless a cryptographically verified PASSWORD_RESET token was provided
    if (!verifiedResetToken) {
      const challengeRes = await pool.query(`
        SELECT id, otp_code_hash, expires_at, is_used 
        FROM auth_challenges 
        WHERE LOWER(email) = $1 
          AND challenge_type = 'PASSWORD_RESET' 
          AND is_used = false 
          AND expires_at > NOW()
        ORDER BY created_at DESC 
        LIMIT 1
      `, [resolvedEmail.toLowerCase()]);

      if (challengeRes.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Verification code has expired or was not requested. Please request a new code.'
        });
      }

      const challenge = challengeRes.rows[0];
      const isOtpMatch = await bcrypt.compare(String(otp).trim(), challenge.otp_code_hash);
      if (!isOtpMatch) {
        await pool.query(`UPDATE auth_challenges SET attempts = attempts + 1 WHERE id = $1`, [challenge.id]);
        return res.status(400).json({
          success: false,
          message: 'Invalid verification code. Please check and try again.'
        });
      }

      // Mark challenge as used
      await pool.query(`UPDATE auth_challenges SET is_used = true WHERE id = $1`, [challenge.id]);
    }

    // Hash and update password
    const newHash = await bcrypt.hash(finalPassword, 10);
    await pool.query(`
      UPDATE users 
      SET password_hash = $1, updated_at = NOW() 
      WHERE id = $2
    `, [newHash, userRes.rows[0].id]);

    // Send password changed security notification
    try {
      emailService.sendPasswordChangedEmail(resolvedEmail, userRes.rows[0]?.full_name).catch(mailErr => {
        console.warn('⚠️ Password changed email dispatch warning:', mailErr.message);
      });
    } catch { /* non-blocking */ }

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully. You can now login with your new password.'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to reset password.',
      error: error.message
    });
  }
};

/**
 * Get current authenticated user profile
 */
exports.getCurrentUser = async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    let userId = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      if (token) {
        let decoded;
        try {
          decoded = jwt.verify(token, JWT_SECRET);
        } catch {
          return res.status(401).json({
            success: false,
            message: 'Invalid or expired authentication token.'
          });
        }
        const sessionActive = await verifyActiveSession(decoded, token);
        if (!sessionActive) {
          return res.status(401).json({
            success: false,
            code: 'TOKEN_REVOKED',
            message: 'Session has been logged out or expired. Please log in again.'
          });
        }
        userId = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
      }
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated.'
      });
    }

    const userRes = await pool.query(`
      SELECT 
        u.id, 
        u.email, 
        u.phone, 
        u.full_name, 
        u.user_type, 
        u.status, 
        u.avatar_url,
        cp.loyalty_tier,
        cp.preferred_language,
        cp.profile_picture_url,
        cp.company_name,
        cp.gst_in
      FROM users u
      LEFT JOIN customer_profiles cp ON cp.user_id = u.id
      WHERE u.id = $1
      LIMIT 1
    `, [userId]);

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    const user = userRes.rows[0];
    const safeUser = {
      id: user.id,
      email: user.email,
      name: user.full_name,
      full_name: user.full_name,
      phone: user.phone,
      user_type: user.user_type,
      status: user.status,
      loyalty_tier: user.loyalty_tier || 'BRONZE',
      preferred_language: user.preferred_language || 'en',
      avatar_url: user.avatar_url || user.profile_picture_url || null,
      company_name: user.company_name || null,
      gst_in: user.gst_in || null
    };

    return res.status(200).json({
      success: true,
      user: safeUser
    });
  } catch (error) {
    console.error('getCurrentUser error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve profile.',
      error: error.message
    });
  }
};

/**
 * Logout authenticated user and revoke backend session in `sessions` table
 * POST /api/v1/auth/logout
 */
exports.logout = async (req, res) => {
  try {
    const authHeader = req.headers && req.headers['authorization'];
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required. Please provide a valid Bearer token.'
      });
    }

    const token = authHeader.substring(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required. Please provide a valid Bearer token.'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Invalid or expired authentication token.'
      });
    }

    const userId = decoded.id || decoded.userId || decoded.customerId || decoded.sub;
    if (!userId) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_INVALID',
        message: 'Invalid authentication token.'
      });
    }

    const sessionActive = await verifyActiveSession(decoded, token);
    if (!sessionActive) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_REVOKED',
        message: 'Session has already been logged out or expired.'
      });
    }

    const tokenHash = hashAuthToken(token);
    const revokeAll = Boolean(req.body && (req.body.all_devices === true || req.body.allDevices === true));

    if (revokeAll) {
      await pool.query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
    } else if (decoded.sid) {
      await pool.query(
        `DELETE FROM sessions WHERE user_id = $1 AND (id = $2 OR refresh_token_hash = $3)`,
        [userId, decoded.sid, tokenHash]
      );
    } else {
      await pool.query(
        `DELETE FROM sessions WHERE user_id = $1 AND refresh_token_hash = $2`,
        [userId, tokenHash]
      );
    }

    return res.status(200).json({
      success: true,
      message: revokeAll
        ? 'Logged out from all devices successfully.'
        : 'Logged out successfully.'
    });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to log out. Please try again.',
      error: error.message
    });
  }
};

/**
 * Google OAuth Authentication (Continue with Google)
 * Authenticates existing customer or seamlessly registers a new one
 * Supports Google Identity Services (GIS) ID tokens, access tokens, and development mock tokens
 */
exports.googleAuth = async (req, res) => {
  try {
    const isTestEnv = process.env.NODE_ENV === 'test';
    const { credential, id_token, token: directToken, access_token, user_info, session_token } = req.body || {};
    const googleToken = credential || id_token || directToken;

    if (!googleToken && !access_token && !(isTestEnv && user_info)) {
      return res.status(400).json({
        success: false,
        message: 'Google authentication credential or token is required.'
      });
    }

    let googleProfile = null;

    // 1. If Google ID token is provided
    if (googleToken) {
      // Only allow mock tokens in automated test environments (NODE_ENV === 'test')
      if (isTestEnv && typeof googleToken === 'string' && googleToken.startsWith('mock_google_token_')) {
        try {
          const payloadPart = googleToken.replace('mock_google_token_', '');
          const decodedPayload = JSON.parse(Buffer.from(payloadPart, 'base64').toString('utf8'));
          if (decodedPayload && decodedPayload.email) {
            googleProfile = {
              email: decodedPayload.email,
              name: decodedPayload.name || decodedPayload.full_name || 'Google User',
              picture: decodedPayload.picture || decodedPayload.avatar_url || null,
              sub: decodedPayload.sub || decodedPayload.id || `google_${Date.now()}`
            };
          }
        } catch {
          googleProfile = null;
        }
      } else {
        // Standard production verification via Google Tokeninfo API
        try {
          const tokeninfoUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(googleToken)}`;
          const fetchResponse = await fetch(tokeninfoUrl, {
            method: 'GET',
            headers: { 'Accept': 'application/json' },
            signal: AbortSignal.timeout(5000)
          });

          if (fetchResponse.ok) {
            const data = await fetchResponse.json();
            const configuredClientId = process.env.GOOGLE_CLIENT_ID;
            const audienceValid = !configuredClientId || !data.aud || data.aud === configuredClientId;
            const emailVerified = data.email_verified !== false && data.email_verified !== 'false';
            if (!audienceValid) {
              console.warn('[Google Auth] Audience mismatch:', data.aud, 'expected:', configuredClientId);
            } else if (!emailVerified) {
              console.warn('[Google Auth] Email is not verified by Google');
            } else if (data.email) {
              googleProfile = {
                email: data.email,
                name: data.name || data.given_name || 'Google User',
                picture: data.picture || null,
                sub: data.sub
              };
            }
          } else {
            console.warn('[Google Auth] Tokeninfo responded with non-200 status');
          }
        } catch (fetchErr) {
          console.warn('[Google Auth] Network call to Google tokeninfo failed:', fetchErr.message);
        }
      }
    }

    // 2. If access_token is provided without ID token, fetch verified Google userinfo
    if (!googleProfile && access_token) {
      try {
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${access_token}` },
          signal: AbortSignal.timeout(5000)
        });
        if (userInfoRes.ok) {
          const data = await userInfoRes.json();
          const emailVerified = data.email_verified !== false && data.email_verified !== 'false';
          if (emailVerified && data.email) {
            googleProfile = {
              email: data.email,
              name: data.name || data.given_name || 'Google User',
              picture: data.picture || null,
              sub: data.sub
            };
          }
        }
      } catch (err) {
        console.warn('[Google Auth] Userinfo fetch failed:', err.message);
      }
    }

    // 3. Test-only fallback for mock user_info payload (blocked in production)
    if (isTestEnv && !googleProfile && user_info && user_info.email) {
      googleProfile = {
        email: user_info.email,
        name: user_info.name || user_info.full_name || 'Google User',
        picture: user_info.picture || user_info.avatar_url || null,
        sub: user_info.id || user_info.sub || `google_${Date.now()}`
      };
    }

    if (!googleProfile || !googleProfile.email) {
      return res.status(401).json({
        success: false,
        message: 'Could not verify Google authentication. Please try again.'
      });
    }

    const normalizedEmail = String(googleProfile.email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email address returned from Google.'
      });
    }

    // Check if user already exists in database
    const userRes = await pool.query(`
      SELECT 
        u.id, 
        u.email, 
        u.phone, 
        u.password_hash, 
        u.full_name, 
        u.user_type, 
        u.status, 
        u.avatar_url,
        cp.loyalty_tier,
        cp.preferred_language,
        cp.profile_picture_url,
        cp.company_name,
        cp.gst_in
      FROM users u
      LEFT JOIN customer_profiles cp ON cp.user_id = u.id
      WHERE LOWER(u.email) = $1
      LIMIT 1
    `, [normalizedEmail]);

    let user;
    let isNewUser = false;

    if (userRes.rows.length > 0) {
      // Existing User: Login
      user = userRes.rows[0];

      if (user.status && user.status !== 'ACTIVE') {
        return res.status(403).json({
          success: false,
          message: `Your account is ${user.status.toLowerCase()}. Please contact customer support.`
        });
      }

      // Update avatar_url or is_email_verified if needed
      if (!user.avatar_url && googleProfile.picture) {
        try {
          await pool.query(
            `UPDATE users SET avatar_url = $1, is_email_verified = true, updated_at = NOW() WHERE id = $2`,
            [googleProfile.picture, user.id]
          );
          user.avatar_url = googleProfile.picture;
        } catch (updateErr) {
          console.warn('[Google Auth] Could not update user avatar:', updateErr.message);
        }
      }
    } else {
      // New User: Seamless Customer Registration
      isNewUser = true;
      const displayName = (googleProfile.name || 'Google Customer').trim().slice(0, 150);
      const formattedPhone = `+91${Date.now().toString().slice(-10)}`;

      const newUserRes = await pool.query(`
        INSERT INTO users (
          email, 
          phone, 
          password_hash, 
          full_name, 
          user_type, 
          status, 
          avatar_url,
          is_phone_verified, 
          is_email_verified
        )
        VALUES ($1, $2, null, $3, 'CUSTOMER', 'ACTIVE', $4, false, true)
        RETURNING id, email, phone, full_name, user_type, status, avatar_url, created_at
      `, [normalizedEmail, formattedPhone, displayName, googleProfile.picture || null]);

      const newUser = newUserRes.rows[0];

      // Create customer profile
      await pool.query(`
        INSERT INTO customer_profiles (user_id, loyalty_tier, preferred_language, profile_picture_url)
        VALUES ($1, 'BRONZE', 'en', $2)
        ON CONFLICT (user_id) DO NOTHING
      `, [newUser.id, googleProfile.picture || null]);

      // Create default notification preferences
      await pool.query(`
        INSERT INTO notification_preferences (user_id)
        VALUES ($1)
        ON CONFLICT (user_id) DO NOTHING
      `, [newUser.id]);

      user = {
        id: newUser.id,
        email: newUser.email,
        phone: newUser.phone,
        full_name: newUser.full_name,
        user_type: newUser.user_type,
        status: newUser.status,
        avatar_url: newUser.avatar_url,
        loyalty_tier: 'BRONZE',
        preferred_language: 'en',
        company_name: null,
        gst_in: null
      };
    }

    // Merge / claim guest cart if session_token provided
    const effectiveSessionToken = session_token || req.headers['x-session-token'];
    if (effectiveSessionToken) {
      try {
        await cartService.getOrCreateCart({
          customerId: user.id,
          sessionToken: effectiveSessionToken
        });
      } catch (err) {
        console.warn('[Google Auth] Cart claim skipped:', err.message);
      }
    }

    // Generate session-backed JWT token
    const token = await createSessionAndSignToken(user, req);

    const safeUser = {
      id: user.id,
      email: user.email,
      name: user.full_name,
      full_name: user.full_name,
      phone: user.phone,
      user_type: user.user_type,
      status: user.status,
      loyalty_tier: user.loyalty_tier || 'BRONZE',
      preferred_language: user.preferred_language || 'en',
      avatar_url: user.avatar_url || user.profile_picture_url || googleProfile.picture || null,
      company_name: user.company_name || null,
      gst_in: user.gst_in || null
    };

    return res.status(200).json({
      success: true,
      message: isNewUser
        ? 'Account created and verified with Google! Welcome to ADAB.'
        : 'Welcome back! Logged in with Google.',
      token,
      user: safeUser,
      is_new_user: isNewUser
    });
  } catch (error) {
    console.error('Google Auth error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to authenticate with Google. Please try again.',
      error: error.message
    });
  }
};
