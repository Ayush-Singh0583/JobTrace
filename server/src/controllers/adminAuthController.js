const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const { signAdminToken } = require('../utils/adminToken');

// Same idea as in authController: a login for an unknown email still does one bcrypt check, so a
// wrong email and a wrong password take the same time and give the same answer.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// POST /api/admin/auth/login  { email, password }  ->  200 { token, admin }
// There is no admin register route. Admins are made from the terminal (scripts/createAdmin.js).
async function adminLogin(req, res) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || email === '' || password === '') {
    return sendError(res, 400, 'Email and password are required');
  }

  const admin = await Admin.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const matches = await bcrypt.compare(password, admin ? admin.passwordHash : DUMMY_HASH);
  if (!admin || !matches) {
    return sendError(res, 401, 'Email or password is wrong');
  }

  res.json({ token: signAdminToken(admin._id), admin });
}

// GET /api/admin/auth/me -> the logged-in admin (requireAdmin found them).
function adminMe(req, res) {
  res.json({ admin: req.admin });
}

module.exports = { adminLogin, adminMe };
