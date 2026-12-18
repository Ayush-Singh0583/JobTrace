const mongoose = require('mongoose');

// Connects to MongoDB. The uri is passed in so the same function works
// for the real database (server.js) and the test database (tests).
async function connectDB(uri) {
  if (!uri) {
    throw new Error('MongoDB connection string is missing. Check your .env file.');
  }
  await mongoose.connect(uri);
  console.log('MongoDB connected');
}

module.exports = connectDB;
