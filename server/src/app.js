const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const driveRoutes = require('./routes/driveRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

// This file only builds the app. It does not call listen(), so tests can import it.
const app = express();

// Allow the React app to call this API from the browser.
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));

// Read JSON request bodies into req.body.
app.use(express.json());

// Health check: tells us the server is up and whether the database is connected.
// readyState 1 means "connected" in Mongoose.
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({ status: 'ok', db: dbConnected ? 'connected' : 'disconnected' });
});

// Every route in driveRoutes.js is served under /api/drives.
app.use('/api/drives', driveRoutes);

// These two must stay last: first unknown routes, then errors.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
