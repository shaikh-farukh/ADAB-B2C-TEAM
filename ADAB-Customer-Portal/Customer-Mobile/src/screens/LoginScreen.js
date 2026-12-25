import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Eye, EyeOff, KeyRound, Lock, Mail, MapPin, Phone, User } from 'lucide-react-native';
import BrandLogo from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import { AuthAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';
import { getOfflinePincodeHint, lookupPincode } from '../utils/pincode';

/**
 * Step 11: Full Login, Email OTP, 3-Step Registration & Password Reset
 * Wired live to Customer-Backend /api/v1/auth/* and PostgreSQL users/sessions.
 */
export default function LoginScreen({ navigation, route, onSuccess, onContinueGuest }) {
  const { loginSuccess, showToast } = useApp();

  const handleAuthComplete = () => {
    if (onSuccess) {
      onSuccess();
      return;
    }
    const dest = route?.params?.redirectTo;
    if (dest && navigation) {
      navigation.replace(dest, route?.params?.redirectParams);
    } else if (navigation?.canGoBack()) {
      navigation.goBack();
    } else if (navigation) {
      navigation.navigate('Home');
    }
  };

  const handleGuestContinue = () => {
    if (onContinueGuest) {
      onContinueGuest();
    } else if (navigation) {
      navigation.navigate('Home');
    }
  };

  const initialMode =
    route?.params?.mode === 'register' || route?.params?.mode === 'signup'
      ? 'register'
      : 'login';

  const [mode, setMode] = useState(initialMode); // 'login' | 'register' | 'forgot' | 'reset'
  const [loginMethod, setLoginMethod] = useState('password'); // 'password' | 'otp'
  const [loginOtpStep, setLoginOtpStep] = useState(1);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginOtp, setLoginOtp] = useState('');
  const [loginOtpTimer, setLoginOtpTimer] = useState(0);

  // 3-Step Sign Up State
  const [signupStep, setSignupStep] = useState(1);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regOtp, setRegOtp] = useState('');
  const [regOtpTimer, setRegOtpTimer] = useState(0);
  const [regHouse, setRegHouse] = useState('');
  const [regBuilding, setRegBuilding] = useState('');
  const [regArea, setRegArea] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regState, setRegState] = useState('');

  // Forgot / Reset Password State
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpHint, setOtpHint] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (loginOtpTimer <= 0) return undefined;
    const t = setInterval(() => setLoginOtpTimer((p) => p - 1), 1000);
    return () => clearInterval(t);
  }, [loginOtpTimer]);

  useEffect(() => {
    if (regOtpTimer <= 0) return undefined;
    const t = setInterval(() => setRegOtpTimer((p) => p - 1), 1000);
    return () => clearInterval(t);
  }, [regOtpTimer]);

  const clearFeedback = () => {
    setError('');
    setInfo('');
  };

  const handlePasswordLogin = async () => {
    const email = loginEmail.trim().toLowerCase();
    if (!email || !loginPassword) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.login(email, loginPassword);
      if (res?.success && res?.user) {
        await loginSuccess(res.user, res.token);
        handleAuthComplete();
      } else {
        setError(res?.message || 'Invalid credentials.');
      }
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendLoginOtp = async () => {
    const email = loginEmail.trim().toLowerCase();
    if (!email) {
      setError('Please enter your registered email address.');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.sendLoginOtp(email);
      if (res?.success) {
        setLoginOtpStep(2);
        setLoginOtpTimer(30);
        setInfo(res.message || 'Verification code sent to your email.');
      } else {
        setError(res?.message || 'Could not send OTP.');
      }
    } catch (err) {
      setError(err.message || 'Could not send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLoginOtp = async () => {
    if (loginOtp.trim().length < 4) {
      setError('Enter the verification code sent to your email.');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.verifyLoginOtp(
        loginEmail.trim().toLowerCase(),
        loginOtp.trim()
      );
      if (res?.success && res?.user) {
        await loginSuccess(res.user, res.token);
        handleAuthComplete();
      } else {
        setError(res?.message || 'Invalid verification code.');
      }
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendRegOtp = async () => {
    const phoneDigits = regPhone.replace(/\D/g, '');
    if (!regName.trim() || !regEmail.trim() || phoneDigits.length !== 10) {
      setError('Enter full name, valid email, and 10-digit mobile number.');
      return;
    }
    if (regPassword.length < 6 || regPassword !== regConfirmPassword) {
      setError('Password must be 6+ characters and match confirmation.');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.sendRegistrationOtp(
        regEmail.trim().toLowerCase(),
        `+91${phoneDigits}`,
        regName.trim()
      );
      if (res?.success) {
        setSignupStep(2);
        setRegOtpTimer(30);
        setInfo(res.message || 'Verification code sent to your email.');
      } else {
        setError(res?.message || 'Could not send verification code.');
      }
    } catch (err) {
      setError(err.message || 'Registration OTP failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegOtp = async () => {
    if (regOtp.trim().length < 4) {
      setError('Enter the verification code.');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.verifyRegistrationOtp(
        regEmail.trim().toLowerCase(),
        regOtp.trim()
      );
      if (res?.success) {
        setSignupStep(3);
        setInfo('Email verified! Now add your primary delivery address.');
      } else {
        setError(res?.message || 'Invalid OTP.');
      }
    } catch (err) {
      setError(err.message || 'Could not verify code.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegPinChange = async (raw) => {
    const clean = raw.replace(/\D/g, '').slice(0, 6);
    setRegPin(clean);
    if (clean.length === 6) {
      const hint = getOfflinePincodeHint(clean);
      if (hint) {
        setRegCity(hint.city);
        setRegState(hint.state);
      }
      const detected = await lookupPincode(clean);
      if (detected?.city) {
        setRegCity(detected.city);
        setRegState(detected.state || '');
      }
    }
  };

  const handleCompleteRegister = async () => {
    if (!regArea.trim() || regPin.length !== 6 || !regCity.trim()) {
      setError('Enter area/locality, city, and 6-digit pincode.');
      return;
    }
    const phoneDigits = regPhone.replace(/\D/g, '');
    const compositeAddress = [
      regHouse.trim() ? `House/Flat ${regHouse.trim()}` : null,
      regBuilding.trim() || null,
      regArea.trim(),
    ]
      .filter(Boolean)
      .join(', ');

    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.register({
        full_name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        phone: `+91${phoneDigits}`,
        password: regPassword,
        otp: regOtp.trim(),
        label: 'Home',
        recipient_name: regName.trim(),
        house_number: regHouse.trim(),
        building_name: regBuilding.trim(),
        area_name: regArea.trim(),
        address_line: compositeAddress,
        address: compositeAddress,
        city: regCity.trim(),
        state: regState.trim(),
        pincode: regPin,
      });
      if (res?.success && res?.user) {
        await loginSuccess(res.user, res.token, res.address || null);
        handleAuthComplete();
      } else {
        setError(res?.message || 'Registration failed.');
      }
    } catch (err) {
      setError(err.message || 'Could not complete registration.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!forgotEmail.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.forgotPassword(forgotEmail.trim().toLowerCase());
      if (res?.success) {
        if (res.otp) setOtpHint(`OTP: ${res.otp}`);
        setMode('reset');
        setInfo(res.message || 'Reset code sent to your email.');
      } else {
        setError(res?.message || 'Could not send reset code.');
      }
    } catch (err) {
      setError(err.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetOtp.trim() || newPassword.length < 6) {
      setError('Enter OTP and a new password (6+ characters).');
      return;
    }
    setLoading(true);
    clearFeedback();
    try {
      const res = await AuthAPI.resetPassword(
        forgotEmail.trim().toLowerCase(),
        resetOtp.trim(),
        newPassword
      );
      if (res?.success) {
        showToast('Password updated! Please sign in.');
        setMode('login');
        setLoginEmail(forgotEmail.trim().toLowerCase());
      } else {
        setError(res?.message || 'Could not reset password.');
      }
    } catch (err) {
      setError(err.message || 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const scrollRef = useRef(null);
  const rootHeightRef = useRef(Dimensions.get('window').height);
  const [keyboardInset, setKeyboardInset] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvent, (event) => {
      const kHeight = event?.endCoordinates?.height || 0;
      const kTop = event?.endCoordinates?.screenY;
      if (Platform.OS === 'android') {
        // Handle both adjustPan (unshrunk root) and adjustResize (already shrunk root)
        if (typeof kTop === 'number' && kTop > 0 && rootHeightRef.current > kTop + 40) {
          setKeyboardInset(Math.max(0, rootHeightRef.current - kTop + 24));
        } else {
          setKeyboardInset(Math.min(kHeight || 24, 32));
        }
      } else {
        setKeyboardInset(24);
      }
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardInset(0);
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  const handleFieldFocus = (fallbackY = 120) => (event) => {
    const targetNode = event?.nativeEvent?.target;
    setTimeout(() => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      if (
        Platform.OS !== 'web' &&
        targetNode &&
        typeof scroller.scrollResponderScrollNativeHandleToKeyboard === 'function'
      ) {
        scroller.scrollResponderScrollNativeHandleToKeyboard(
          targetNode,
          96,
          true,
        );
        return;
      }
      scroller.scrollTo?.({ y: fallbackY, animated: true });
    }, 110);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onLayout={(e) => {
        const h = e?.nativeEvent?.layout?.height;
        if (h) rootHeightRef.current = h;
      }}
      style={styles.root}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.container,
          keyboardInset > 0 && {
            justifyContent: 'flex-start',
            paddingTop: 16,
            paddingBottom: keyboardInset + 40,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.brandRow}>
            <BrandLogo variant="default" />
          </View>

          {/* Mode Tabs */}
          {mode === 'login' || mode === 'register' ? (
            <View style={styles.modeTabs}>
              <Pressable
                onPress={() => {
                  clearFeedback();
                  setMode('login');
                }}
                style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    mode === 'login' && styles.modeTabTextActive,
                  ]}
                >
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  clearFeedback();
                  setMode('register');
                  setSignupStep(1);
                }}
                style={[
                  styles.modeTab,
                  mode === 'register' && styles.modeTabActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    mode === 'register' && styles.modeTabTextActive,
                  ]}
                >
                  Create Account
                </Text>
              </Pressable>
            </View>
          ) : null}

          {error ? <Text style={styles.errorBox}>{error}</Text> : null}
          {info ? <Text style={styles.infoBox}>{info}</Text> : null}

          {/* LOGIN FLOW */}
          {mode === 'login' ? (
            <>
              <View style={styles.methodRow}>
                <Pressable
                  onPress={() => {
                    clearFeedback();
                    setLoginMethod('password');
                  }}
                  style={[
                    styles.methodChip,
                    loginMethod === 'password' && styles.methodChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.methodText,
                      loginMethod === 'password' && styles.methodTextActive,
                    ]}
                  >
                    Password
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    clearFeedback();
                    setLoginMethod('otp');
                    setLoginOtpStep(1);
                  }}
                  style={[
                    styles.methodChip,
                    loginMethod === 'otp' && styles.methodChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.methodText,
                      loginMethod === 'otp' && styles.methodTextActive,
                    ]}
                  >
                    Email OTP
                  </Text>
                </Pressable>
              </View>

              <View style={styles.inputBox}>
                <Mail size={16} color={COLORS.text.subtle} />
                <TextInput
                  value={loginEmail}
                  onChangeText={setLoginEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="customer@gmail.com"
                  placeholderTextColor={COLORS.text.placeholder}
                  onFocus={handleFieldFocus(40)}
                  style={styles.input}
                />
              </View>

              {loginMethod === 'password' ? (
                <>
                  <View style={styles.inputBox}>
                    <Lock size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={loginPassword}
                      onChangeText={setLoginPassword}
                      secureTextEntry={!showPassword}
                      placeholder="Password"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(110)}
                      style={styles.input}
                      onSubmitEditing={handlePasswordLogin}
                    />
                    <Pressable onPress={() => setShowPassword((v) => !v)}>
                      {showPassword ? (
                        <EyeOff size={16} color={COLORS.text.subtle} />
                      ) : (
                        <Eye size={16} color={COLORS.text.subtle} />
                      )}
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => {
                      clearFeedback();
                      setForgotEmail(loginEmail);
                      setMode('forgot');
                    }}
                    style={styles.forgotLink}
                  >
                    <Text style={styles.forgotText}>Forgot password?</Text>
                  </Pressable>

                  <Pressable
                    onPress={handlePasswordLogin}
                    disabled={loading}
                    style={[styles.submitBtn, loading && styles.disabled]}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.text.inverse} />
                    ) : (
                      <Text style={styles.submitText}>Sign In</Text>
                    )}
                  </Pressable>
                </>
              ) : loginOtpStep === 1 ? (
                <Pressable
                  onPress={handleSendLoginOtp}
                  disabled={loading}
                  style={[styles.submitBtn, loading && styles.disabled]}
                >
                  {loading ? (
                    <ActivityIndicator color={COLORS.text.inverse} />
                  ) : (
                    <Text style={styles.submitText}>Send Login Code</Text>
                  )}
                </Pressable>
              ) : (
                <>
                  <View style={styles.inputBox}>
                    <KeyRound size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={loginOtp}
                      onChangeText={setLoginOtp}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="6-digit Email OTP"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(110)}
                      style={styles.input}
                    />
                  </View>
                  <Pressable
                    onPress={handleVerifyLoginOtp}
                    disabled={loading}
                    style={[styles.submitBtn, loading && styles.disabled]}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.text.inverse} />
                    ) : (
                      <Text style={styles.submitText}>Verify &amp; Sign In</Text>
                    )}
                  </Pressable>
                  {loginOtpTimer > 0 ? (
                    <Text style={styles.timerText}>
                      Resend available in {loginOtpTimer}s
                    </Text>
                  ) : (
                    <Pressable onPress={handleSendLoginOtp}>
                      <Text style={styles.linkText}>Resend Code</Text>
                    </Pressable>
                  )}
                </>
              )}
            </>
          ) : null}

          {/* 3-STEP REGISTRATION FLOW */}
          {mode === 'register' ? (
            <>
              <Text style={styles.stepIndicator}>Step {signupStep} of 3</Text>
              {signupStep === 1 ? (
                <>
                  <View style={styles.inputBox}>
                    <User size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regName}
                      onChangeText={setRegName}
                      placeholder="Full Name"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(40)}
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.inputBox}>
                    <Mail size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regEmail}
                      onChangeText={setRegEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      placeholder="Email Address"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(100)}
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.inputBox}>
                    <Phone size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regPhone}
                      onChangeText={(v) =>
                        setRegPhone(v.replace(/\D/g, '').slice(0, 10))
                      }
                      keyboardType="phone-pad"
                      maxLength={10}
                      placeholder="10-digit Mobile Number"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(160)}
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.inputBox}>
                    <Lock size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regPassword}
                      onChangeText={setRegPassword}
                      secureTextEntry
                      placeholder="Create Password (6+ chars)"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(220)}
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.inputBox}>
                    <Lock size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regConfirmPassword}
                      onChangeText={setRegConfirmPassword}
                      secureTextEntry
                      placeholder="Confirm Password"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(280)}
                      style={styles.input}
                    />
                  </View>
                  <Pressable
                    onPress={handleSendRegOtp}
                    disabled={loading}
                    style={[styles.submitBtn, loading && styles.disabled]}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.text.inverse} />
                    ) : (
                      <Text style={styles.submitText}>Continue &amp; Verify Email</Text>
                    )}
                  </Pressable>
                </>
              ) : signupStep === 2 ? (
                <>
                  <View style={styles.inputBox}>
                    <KeyRound size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regOtp}
                      onChangeText={setRegOtp}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="Enter 6-digit OTP"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(80)}
                      style={styles.input}
                    />
                  </View>
                  <Pressable
                    onPress={handleVerifyRegOtp}
                    disabled={loading}
                    style={[styles.submitBtn, loading && styles.disabled]}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.text.inverse} />
                    ) : (
                      <Text style={styles.submitText}>Verify OTP</Text>
                    )}
                  </Pressable>
                  {regOtpTimer > 0 ? (
                    <Text style={styles.timerText}>
                      Resend available in {regOtpTimer}s
                    </Text>
                  ) : (
                    <Pressable onPress={handleSendRegOtp}>
                      <Text style={styles.linkText}>Resend Verification Code</Text>
                    </Pressable>
                  )}
                </>
              ) : (
                <>
                  <View style={styles.twoCol}>
                    <TextInput
                      value={regPin}
                      onChangeText={handleRegPinChange}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="Pincode"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(40)}
                      style={[styles.plainInput, styles.half]}
                    />
                    <TextInput
                      value={regCity}
                      onChangeText={setRegCity}
                      placeholder="City"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(40)}
                      style={[styles.plainInput, styles.half]}
                    />
                  </View>
                  <View style={styles.twoCol}>
                    <TextInput
                      value={regState}
                      onChangeText={setRegState}
                      placeholder="State"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(110)}
                      style={[styles.plainInput, styles.half]}
                    />
                    <TextInput
                      value={regHouse}
                      onChangeText={setRegHouse}
                      placeholder="Flat / House No."
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(110)}
                      style={[styles.plainInput, styles.half]}
                    />
                  </View>
                  <View style={styles.inputBox}>
                    <MapPin size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regBuilding}
                      onChangeText={setRegBuilding}
                      placeholder="Building / Society (optional)"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(180)}
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.inputBox}>
                    <MapPin size={16} color={COLORS.text.subtle} />
                    <TextInput
                      value={regArea}
                      onChangeText={setRegArea}
                      placeholder="Area / Street / Locality"
                      placeholderTextColor={COLORS.text.placeholder}
                      onFocus={handleFieldFocus(240)}
                      style={styles.input}
                    />
                  </View>
                  <Pressable
                    onPress={handleCompleteRegister}
                    disabled={loading}
                    style={[styles.submitBtn, loading && styles.disabled]}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.text.inverse} />
                    ) : (
                      <Text style={styles.submitText}>Create ADAB Account</Text>
                    )}
                  </Pressable>
                </>
              )}
            </>
          ) : null}

          {/* FORGOT / RESET PASSWORD */}
          {mode === 'forgot' ? (
            <>
              <Text style={styles.sectionTitle}>Reset Password</Text>
              <View style={styles.inputBox}>
                <Mail size={16} color={COLORS.text.subtle} />
                <TextInput
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="Registered Email"
                  placeholderTextColor={COLORS.text.placeholder}
                  onFocus={handleFieldFocus(80)}
                  style={styles.input}
                />
              </View>
              <Pressable
                onPress={handleForgotPassword}
                disabled={loading}
                style={styles.submitBtn}
              >
                <Text style={styles.submitText}>Send Reset OTP</Text>
              </Pressable>
              <Pressable onPress={() => setMode('login')}>
                <Text style={styles.linkText}>Back to Sign In</Text>
              </Pressable>
            </>
          ) : null}

          {mode === 'reset' ? (
            <>
              <Text style={styles.sectionTitle}>Set New Password</Text>
              {otpHint ? <Text style={styles.infoBox}>{otpHint}</Text> : null}
              <View style={styles.inputBox}>
                <KeyRound size={16} color={COLORS.text.subtle} />
                <TextInput
                  value={resetOtp}
                  onChangeText={setResetOtp}
                  keyboardType="number-pad"
                  placeholder="6-digit OTP"
                  placeholderTextColor={COLORS.text.placeholder}
                  onFocus={handleFieldFocus(80)}
                  style={styles.input}
                />
              </View>
              <View style={styles.inputBox}>
                <Lock size={16} color={COLORS.text.subtle} />
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                  placeholder="New Password"
                  placeholderTextColor={COLORS.text.placeholder}
                  onFocus={handleFieldFocus(140)}
                  style={styles.input}
                />
              </View>
              <Pressable
                onPress={handleResetPassword}
                disabled={loading}
                style={styles.submitBtn}
              >
                <Text style={styles.submitText}>Update Password</Text>
              </Pressable>
            </>
          ) : null}

          <Pressable onPress={handleGuestContinue} style={styles.guestBtn}>
            <Text style={styles.guestText}>Continue as Guest</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingVertical: 20,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 20,
    gap: 12,
    ...SHADOWS.card,
  },
  brandRow: {
    alignItems: 'center',
    marginBottom: 4,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface.subtle,
    borderRadius: RADII.control,
    padding: 4,
  },
  modeTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabActive: {
    backgroundColor: COLORS.surface.card,
    ...SHADOWS.card,
  },
  modeTabText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  modeTabTextActive: {
    color: COLORS.brand[700],
  },
  methodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  methodChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodChipActive: {
    backgroundColor: COLORS.brand[50],
    borderColor: COLORS.brand[700],
  },
  methodText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  methodTextActive: {
    color: COLORS.brand[700],
  },
  sectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  stepIndicator: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.brand[700],
    textTransform: 'uppercase',
  },
  inputBox: {
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface.card,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.text.main,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  plainInput: {
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.main,
  },
  half: {
    flex: 1,
  },
  forgotLink: {
    alignSelf: 'flex-end',
  },
  forgotText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  submitBtn: {
    minHeight: 46,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
  submitText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  errorBox: {
    backgroundColor: COLORS.semantic.dangerBg,
    color: COLORS.semantic.danger,
    padding: 10,
    borderRadius: 10,
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
  infoBox: {
    backgroundColor: COLORS.brand[50],
    color: COLORS.brand[900],
    padding: 10,
    borderRadius: 10,
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
  timerText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
    textAlign: 'center',
  },
  linkText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.brand[700],
    textAlign: 'center',
  },
  guestBtn: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
});
