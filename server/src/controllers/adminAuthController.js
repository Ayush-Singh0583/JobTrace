const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const { signAdminToken } = require('../utils/adminToken');
const sendError = require('../utils/sendError');

// Same idea as in authController: a login for an unknown account still does one bcrypt check, so an
// unknown account and a wrong password take the same time and give the same answer.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

// POST /api/admin/auth/login  { username, password }  or  { email, password }  ->  200 { token, admin }
// There is no admin register route. Admins are made from the terminal (scripts/createAdmin.js).
async function adminLogin(req, res) {
  const { username, email, password } = req.body ?? {};
  const who = username ?? email;
  if (typeof who !== 'string' || typeof password !== 'string' || who === '' || password === '') {
    return sendError(res, 400, 'Username (or email) and password are required');
  }

  const admin = await Admin.findByLogin({ username, email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, admin ? admin.passwordHash : DUMMY_HASH);
  if (!admin || !matches) {
    return sendError(res, 401, `${username == null ? 'Email' : 'Username'} or password is wrong`);
  }

  res.json({ token: signAdminToken(admin._id), admin });
}

// GET /api/admin/auth/me -> the logged-in admin (requireAdmin found them).
function adminMe(req, res) {
  res.json({ admin: req.admin });
}

module.exports = { adminLogin, adminMe };
