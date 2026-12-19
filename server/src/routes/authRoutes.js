const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const requireAuth = require('../middleware/requireAuth');
const createAuthLimiter = require('../middleware/authLimiter');

const router = express.Router();

// Register and login are open to everyone (you cannot have a token before you log in).
// Each has its own limiter (and its own count), so guessing passwords or making accounts in bulk
// is slowed down. The limiter runs first: over the limit, the request stops there with a 429.
router.post('/register', createAuthLimiter(), register);
router.post('/login', createAuthLimiter(), login);
// "me" needs a token.
router.get('/me', requireAuth, getMe);

module.exports = router;
