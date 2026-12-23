const request = require('supertest');
const express = require('express');

jest.mock('../../src/services/googleAuthService', () => ({
  verifyGoogleToken: jest.fn(),
}));

jest.mock('../../src/services/emailOtpService', () => ({
  verifyOTP: jest.fn(),
  sendOTPEmail: jest.fn(),
  saveOTP: jest.fn(),
}));

const mockUsers = [];

function mockQueryHandler(sql, params = []) {
  const norm = sql.replace(/\s+/g, ' ').trim();

  // Duplicate phone check in signupWithPassword
  if (norm.includes('SELECT id FROM users WHERE REGEXP_REPLACE')) {
    const digits = params[0];
    const found = mockUsers.find((u) => u.phone.replace(/\D/g, '').endsWith(digits));
    return { rows: found ? [{ id: found.id }] : [] };
  }

  // Duplicate email check in signupWithPassword
  if (norm.includes('SELECT id FROM users WHERE LOWER(COALESCE(email')) {
    const email = params[0];
    const found = mockUsers.find((u) => (u.email || '').toLowerCase() === email);
    return { rows: found ? [{ id: found.id }] : [] };
  }

  // Login by email lookup
  if (norm.includes('FROM users u LEFT JOIN seller_profiles sp ON sp.user_id = u.id WHERE LOWER(COALESCE(u.email')) {
    const email = params[0];
    const found = mockUsers.find((u) => (u.email || '').toLowerCase() === email);
    return { rows: found ? [{ ...found }] : [] };
  }

  // Login by phone lookup
  if (norm.includes('FROM users u LEFT JOIN seller_profiles sp ON sp.user_id = u.id WHERE RIGHT(REGEXP_REPLACE(u.phone')) {
    const digits = params[0];
    const found = mockUsers.find((u) => u.phone.replace(/\D/g, '').slice(-10) === digits);
    return { rows: found ? [{ ...found }] : [] };
  }

  // Single CTE signupWithPassword
  if (norm.includes('WITH new_user AS ( INSERT INTO users')) {
    const [phone, hashedPassword, fullName, storeName, email, isPhoneVerified, storePhone] = params;
    const newUser = {
      id: `user-${mockUsers.length + 1}`,
      phone,
      password_hash: hashedPassword,
      full_name: fullName,
      email,
      user_type: 'SELLER',
      status: 'ACTIVE',
      is_phone_verified: isPhoneVerified,
      store_phone: storePhone,
    };
    mockUsers.push(newUser);
    return {
      rows: [{
        user_row: newUser,
        profile_row: { id: `sp-${mockUsers.length}`, legal_name: storeName, entity_type: 'Sole Proprietorship', kyc_status: 'DRAFT', onboarding_step: 1 },
        store_row: { id: `store-${mockUsers.length}`, store_name: storeName, phone: storePhone, email },
      }],
    };
  }

  // Onboarding lookup
  if (norm.includes('WITH ensured_steps AS (')) {
    const uid = params[0];
    const u = mockUsers.find((entry) => entry.id === uid);
    if (!u) return { rows: [] };
    return {
      rows: [{
        profile: { id: u.id, full_name: u.full_name, email: u.email, phone: u.phone, seller_profile_id: 'sp-1', kyc_status: 'DRAFT' },
        store: { id: 'store-1', store_name: `${u.full_name} Store`, phone: u.store_phone ?? '' },
        bank_account: null,
        steps_row: { step1: false },
      }],
    };
  }

  // Reset password update
  if (norm.includes('UPDATE users SET password_hash = $1')) {
    const [newHash, uid] = params;
    const u = mockUsers.find((entry) => entry.id === uid);
    if (u) u.password_hash = newHash;
    return { rowCount: u ? 1 : 0 };
  }

  // resetPassword user lookup
  if (norm.includes('SELECT u.id, u.phone, u.email FROM users u WHERE LOWER')) {
    const found = mockUsers.find((u) => (u.email || '').toLowerCase() === params[0]);
    return { rows: found ? [{ id: found.id, phone: found.phone, email: found.email }] : [] };
  }

  return { rows: [] };
}

jest.mock('../../db', () => ({
  query: jest.fn(async (sql, params) => mockQueryHandler(sql, params)),
  connect: jest.fn(),
}));

const googleAuthService = require('../../src/services/googleAuthService');
const emailOtpService = require('../../src/services/emailOtpService');
const actualEmailOtpService = jest.requireActual('../../src/services/emailOtpService');
const sellerRoutes = require('../../src/routes/seller');

const app = express();
app.use(express.json());
app.use('/api/v1/seller', sellerRoutes);

describe('Auth Hardening — No Auto-Signup on Password Login & No Hardcoded adab1234', () => {
  beforeEach(() => {
    mockUsers.length = 0;
    jest.clearAllMocks();
  });

  it('rejects password login when account does not exist instead of auto-creating an account', async () => {
    const res = await request(app)
      .post('/api/v1/seller/auth/login')
      .send({ email: 'stranger@adab.com', password: 'anypassword123', idMode: 'email' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toMatch(/No seller account found/i);
    expect(mockUsers).toHaveLength(0);
  });

  it('creates Google-authenticated new sellers as passwordless with non-colliding EMAIL- sentinel phone (rejecting adab1234 login)', async () => {
    googleAuthService.verifyGoogleToken.mockResolvedValueOnce({
      email: 'googlemerchant@adab.com',
      name: 'Google Merchant',
    });

    const googleRes = await request(app)
      .post('/api/v1/seller/auth/google')
      .send({ idToken: 'valid-google-token' });

    expect(googleRes.status).toBe(200);
    expect(googleRes.body.data.isNewSignup).toBe(true);
    expect(mockUsers).toHaveLength(1);
    expect(mockUsers[0].password_hash).toBeNull();
    expect(mockUsers[0].phone).toMatch(/^EMAIL-[a-z]{8,}$/);
    expect(mockUsers[0].store_phone).toBe('');

    const passLoginRes = await request(app)
      .post('/api/v1/seller/auth/login')
      .send({ email: 'googlemerchant@adab.com', password: 'adab1234', idMode: 'email' });

    expect(passLoginRes.status).toBe(401);
    expect(passLoginRes.body.error).toMatch(/Google or OTP sign-in/i);
  });

  it('creates email-OTP new sellers as passwordless with non-digit sentinel phone (rejecting adab1234 login)', async () => {
    emailOtpService.verifyOTP.mockReturnValueOnce({ success: true });

    const otpRes = await request(app)
      .post('/api/v1/seller/auth/login-otp')
      .send({ email: 'otpmerchant@adab.com', otp: '654321', idMode: 'email' });

    expect(otpRes.status).toBe(200);
    expect(mockUsers).toHaveLength(1);
    expect(mockUsers[0].password_hash).toBeNull();
    expect(mockUsers[0].phone).toMatch(/^EMAIL-[a-z]{8,}$/);
    expect(mockUsers[0].store_phone).toBe('');

    const passLoginRes = await request(app)
      .post('/api/v1/seller/auth/login')
      .send({ email: 'otpmerchant@adab.com', password: 'adab1234', idMode: 'email' });

    expect(passLoginRes.status).toBe(401);
    expect(passLoginRes.body.error).toMatch(/Google or OTP sign-in/i);
  });

  it('allows setting a real password via resetPassword and logging in normally afterward', async () => {
    googleAuthService.verifyGoogleToken.mockResolvedValueOnce({
      email: 'resettest@adab.com',
      name: 'Reset Merchant',
    });

    await request(app)
      .post('/api/v1/seller/auth/google')
      .send({ idToken: 'valid-token' });

    emailOtpService.verifyOTP.mockReturnValueOnce({ success: true });
    const resetRes = await request(app)
      .post('/api/v1/seller/auth/reset-password')
      .send({ email: 'resettest@adab.com', otp: '998877', newPassword: 'StrongPassword99', idMode: 'email' });

    expect(resetRes.status).toBe(200);
    expect(mockUsers[0].password_hash).not.toBeNull();

    const loginRes = await request(app)
      .post('/api/v1/seller/auth/login')
      .send({ email: 'resettest@adab.com', password: 'StrongPassword99', idMode: 'email' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTruthy();
  });
});

describe('Auth Hardening — OTP Demo Bypass Gating', () => {
  let prevNodeEnv;
  let prevAllowDemoOtp;
  let prevAllowSmsDemoOtp;
  let prevJwtSecret;

  beforeEach(() => {
    mockUsers.length = 0;
    jest.clearAllMocks();
    prevNodeEnv = process.env.NODE_ENV;
    prevAllowDemoOtp = process.env.ALLOW_DEMO_OTP;
    prevAllowSmsDemoOtp = process.env.ALLOW_SMS_DEMO_OTP;
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = prevJwtSecret || 'adab_test_secret_key_32_characters_long_min!';
  });

  afterEach(() => {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevAllowDemoOtp === undefined) delete process.env.ALLOW_DEMO_OTP;
    else process.env.ALLOW_DEMO_OTP = prevAllowDemoOtp;
    if (prevAllowSmsDemoOtp === undefined) delete process.env.ALLOW_SMS_DEMO_OTP;
    else process.env.ALLOW_SMS_DEMO_OTP = prevAllowSmsDemoOtp;
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;
  });

  it('rejects demo OTP 123456 on reset-password even when ALLOW_DEMO_OTP=true in non-production, succeeding only with a verified OTP', async () => {
    googleAuthService.verifyGoogleToken.mockResolvedValueOnce({
      email: 'resetgate@adab.com',
      name: 'Reset Gate Merchant',
    });
    await request(app)
      .post('/api/v1/seller/auth/google')
      .send({ idToken: 'valid-token' });

    process.env.NODE_ENV = 'development';
    process.env.ALLOW_DEMO_OTP = 'true';
    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));

    const blockedRes = await request(app)
      .post('/api/v1/seller/auth/reset-password')
      .send({ email: 'resetgate@adab.com', otp: '123456', newPassword: 'NewStrongPassword99', idMode: 'email' });

    expect(blockedRes.status).toBe(400);
    expect(blockedRes.body.success).toBe(false);
    expect(blockedRes.body.error).toMatch(/Invalid or expired OTP code/i);
    expect(emailOtpService.verifyOTP).toHaveBeenCalledWith('resetgate@adab.com', '123456', { allowDemoBypass: false });
    expect(mockUsers[0].password_hash).toBeNull();

    emailOtpService.verifyOTP.mockReturnValueOnce({ success: true });
    const okRes = await request(app)
      .post('/api/v1/seller/auth/reset-password')
      .send({ email: 'resetgate@adab.com', otp: '998877', newPassword: 'NewStrongPassword99', idMode: 'email' });

    expect(okRes.status).toBe(200);
    expect(mockUsers[0].password_hash).not.toBeNull();
  });

  it('delegates login-otp 123456 to emailOtpService.verifyOTP and blocks unless ALLOW_DEMO_OTP=true in non-production', async () => {
    process.env.NODE_ENV = 'development';
    delete process.env.ALLOW_DEMO_OTP;
    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));

    const deniedRes = await request(app)
      .post('/api/v1/seller/auth/login-otp')
      .send({ email: 'demologintest@adab.com', otp: '123456', idMode: 'email' });

    expect(deniedRes.status).toBe(400);
    expect(deniedRes.body.success).toBe(false);
    expect(deniedRes.body.error).toBe('Invalid or expired OTP code. Please try again.');
    expect(emailOtpService.verifyOTP).toHaveBeenCalledWith('demologintest@adab.com', '123456', { channel: 'email' });

    process.env.ALLOW_DEMO_OTP = 'true';
    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));

    const allowedRes = await request(app)
      .post('/api/v1/seller/auth/login-otp')
      .send({ email: 'demologintest@adab.com', otp: '123456', idMode: 'email' });

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.data.token).toBeTruthy();

    process.env.NODE_ENV = 'production';
    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));

    const prodDeniedRes = await request(app)
      .post('/api/v1/seller/auth/login-otp')
      .send({ email: 'demologintest@adab.com', otp: '123456', idMode: 'email' });

    expect(prodDeniedRes.status).toBe(400);
    expect(prodDeniedRes.body.error).toBe('Invalid or expired OTP code. Please try again.');
  });

  it('permits 123456 for SMS phone verification (verify-otp & login-otp) in non-production while blocking email and phone password resets', async () => {
    process.env.NODE_ENV = 'development';
    delete process.env.ALLOW_DEMO_OTP;
    delete process.env.ALLOW_SMS_DEMO_OTP;

    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));
    const smsVerifyRes = await request(app)
      .post('/api/v1/seller/auth/verify-otp')
      .send({ phone: '9876543210', email: 'stale@adab.com', otp: '123456', idMode: 'phone' });

    expect(smsVerifyRes.status).toBe(200);
    expect(smsVerifyRes.body.success).toBe(true);
    expect(emailOtpService.verifyOTP).toHaveBeenCalledWith('9876543210', '123456', { channel: 'sms' });

    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));
    const emailVerifyRes = await request(app)
      .post('/api/v1/seller/auth/verify-otp')
      .send({ email: 'verifytest@adab.com', otp: '123456', idMode: 'email' });

    expect(emailVerifyRes.status).toBe(400);
    expect(emailVerifyRes.body.success).toBe(false);

    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));
    const smsLoginRes = await request(app)
      .post('/api/v1/seller/auth/login-otp')
      .send({ phone: '9876543210', otp: '123456', idMode: 'phone' });

    expect(smsLoginRes.status).toBe(200);
    expect(smsLoginRes.body.data.token).toBeTruthy();

    emailOtpService.verifyOTP.mockImplementationOnce((...args) => actualEmailOtpService.verifyOTP(...args));
    const phoneResetBlocked = await request(app)
      .post('/api/v1/seller/auth/reset-password')
      .send({ phone: '9876543210', otp: '123456', newPassword: 'NewStrongPassword99', idMode: 'phone' });

    expect(phoneResetBlocked.status).toBe(400);
    expect(phoneResetBlocked.body.error).toMatch(/Invalid or expired OTP code/i);
  });
});
