const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const { changeEmail, deleteAccount } = require('../controllers/accountController');
const requireAuth = require('../middleware/requireAuth');
const createAuthLimiter = require('../middleware/authLimiter');
const createAccountLimiter = require('../middleware/accountLimiter');
const createHumanCheck = require('../middleware/requireHumanCheck');
const createOtpController = require('../controllers/otpController');
const createPasswordController = require('../controllers/passwordController');
const { REGISTER_RATE_LIMIT_MAX } = require('../config/constants');
const { signToken } = require('../utils/token');
const User = require('../models/User');

const router = express.Router();
const otp = createOtpController(User, (req) => req.user);
const password = createPasswordController(User, (req) => req.user, signToken);

// Register and login are open to everyone (you cannot have a token before you log in).
// Each has its own limiter (and its own count), so guessing passwords or making accounts in bulk
// is slowed down. The limiter runs first: over the limit, the request stops there with a 429.
// Then the "are you human" puzzle, so the slow part (bcrypt) only runs for a request that did some work.
// Last the count of wrong passwords for this one account.
router.post('/register', createAuthLimiter({ max: REGISTER_RATE_LIMIT_MAX }), createHumanCheck(), register);
router.post('/login', createAuthLimiter(), createHumanCheck(), createAccountLimiter(), login);
router.post('/reset-password', createAuthLimiter(), createHumanCheck(), password.resetPassword); // it counts wrong codes itself

// "me" needs a token.
router.get('/me', requireAuth, getMe);
router.post('/otp/confirm', createAuthLimiter(), requireAuth, otp.confirm);

// These need a token AND ask for the password again. One limiter for all of them, so somebody with a stolen
// token gets 10 guesses in total and not 10 on every route.
const askPassword = [createAuthLimiter(), requireAuth, createAccountLimiter()];
router.post('/otp/setup', askPassword, otp.setup);
router.post('/otp/backup-codes', askPassword, otp.renewBackupCodes);
router.post('/change-password', askPassword, password.changePassword);
router.put('/email', askPassword, changeEmail);
router.post('/delete-account', askPassword, deleteAccount);

module.exports = router;
