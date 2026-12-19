// Load .env first, so process.env is filled before the other files read it.
require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');
const Drive = require('./models/Drive');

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
    await connectDB(process.env.MONGO_URI);
    // Older databases still have the old unique index (company + role for everyone). This makes the
    // database match the model: it adds the new index (user + company + role) and drops the old one.
    await Drive.syncIndexes();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
