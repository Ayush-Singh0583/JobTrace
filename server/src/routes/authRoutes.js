const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// Register and login are open to everyone (you cannot have a token before you log in).
router.post('/register', register);
router.post('/login', login);
// "me" needs a token.
router.get('/me', requireAuth, getMe);

module.exports = router;
