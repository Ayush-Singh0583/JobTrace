// Load .env first, so process.env is filled before the other files read it.
require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');
const syncIndexes = require('./config/syncIndexes');
const { resumePublishJobs } = require('./utils/publishSet');

const PORT = process.env.PORT || 5000;

// Connect to the database first. Only start listening if that worked.
async function start() {
  try {
    // Without it nobody could log in (and tokens could not be signed), so stop with a clear message.
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing. Add it to server/.env (see .env.example).');
    }
    // Admin tokens need their own secret, and it must not be the same text as the user secret,
    // otherwise the two kinds of token would not be separate any more.
    if (!process.env.ADMIN_JWT_SECRET) {
      throw new Error('ADMIN_JWT_SECRET is missing. Add it to server/.env (see .env.example).');
    }
    if (process.env.ADMIN_JWT_SECRET === process.env.JWT_SECRET) {
      throw new Error('ADMIN_JWT_SECRET must be different from JWT_SECRET.');
    }
    // The reset-code secrets are encrypted with it (see utils/totp.js).
    if (!process.env.OTP_SECRET_KEY) {
      throw new Error('OTP_SECRET_KEY is missing. Add it to server/.env (see .env.example).');
    }
    await connectDB(process.env.MONGO_URI);
    await syncIndexes(); // an older database gets the new indexes here, and loses the ones it no longer needs
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
    // Finish what a restart cut off. The server is already answering requests meanwhile.
    resumePublishJobs().catch((err) => console.error('Could not continue publishing:', err.message));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
