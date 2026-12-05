const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// Customer Auth Endpoints
router.post('/login', authController.login);
router.post('/send-login-otp', authController.sendLoginOtp);
router.post('/verify-login-otp', authController.verifyLoginOtp);
router.post('/login-otp', authController.verifyLoginOtp); // alias
router.post('/register', authController.register);
router.post('/signup', authController.register); // alias for signup
router.post('/google', authController.googleAuth);
router.post('/google-auth', authController.googleAuth); // alias
router.post('/send-registration-otp', authController.sendRegistrationOtp);
router.post('/send-otp', authController.sendRegistrationOtp); // alias
router.post('/verify-registration-otp', authController.verifyRegistrationOtp);
router.post('/verify-otp', authController.verifyRegistrationOtp); // alias
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.get('/me', authController.getCurrentUser);
router.post('/logout', authController.logout);

module.exports = router;
