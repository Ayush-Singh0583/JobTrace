const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const driveRoutes = require('./routes/driveRoutes');
const problemRoutes = require('./routes/problemRoutes');
const prepRoutes = require('./routes/prepRoutes');
const campusDriveRoutes = require('./routes/campusDriveRoutes');
const profileRoutes = require('./routes/profileRoutes');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const requireAuth = require('./middleware/requireAuth');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

// This file only builds the app. It does not call listen(), so tests can import it.
const app = express();

// On a host like Render the app sits behind the host's proxy, so every request seems to come from
// the proxy's address. "trust proxy 1" tells Express to believe the first proxy and read the real
// visitor address from the X-Forwarded-For header. The login rate limiter counts per address, so
// without this all visitors would share one count. Only in production: on your own computer there
// is no proxy, and trusting the header would let anyone fake their address.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Allow the React app to call this API from the browser.
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));

// Read JSON request bodies into req.body. The limit is raised from the default 100 kb because
// one CSV import can send up to 500 rows.
app.use(express.json({ limit: '1mb' }));

// Health check: tells us the server is up and whether the database is connected.
// readyState 1 means "connected" in Mongoose.
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({ status: 'ok', db: dbConnected ? 'connected' : 'disconnected' });
});

// Register, login and "who am I". Open to everyone, except /me (it checks the token itself).
app.use('/api/auth', authRoutes);

// The admin panel's API. It has its own login and its own kind of token (see middleware/requireAdmin.js),
// and it never touches a user's drives or problems: only problem sets and totals.
app.use('/api/admin', adminRoutes);

// Everything below is private. requireAuth runs first: without a good token the request stops
// there with a 401, and with one, req.user is the logged-in person.

// Every route in driveRoutes.js is served under /api/drives.
app.use('/api/drives', requireAuth, driveRoutes);

// The student's profile (the details shared with the placement office when applying).
app.use('/api/profile', requireAuth, profileRoutes);

// What the placement office published, and "Track" (a student's own entry for a campus drive).
app.use('/api/campus-drives', requireAuth, campusDriveRoutes);

// The one route that uses both drives and problems: GET /api/drives/:id/prep (see prepController.js).
app.use('/api/drives', requireAuth, prepRoutes);

// The DSA practice log lives under /api/problems.
app.use('/api/problems', requireAuth, problemRoutes);

// These two must stay last: first unknown routes, then errors.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
