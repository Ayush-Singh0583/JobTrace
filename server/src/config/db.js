const mongoose = require('mongoose');

// Connects to MongoDB. The uri is passed in so the same function works
// for the real database (server.js) and the test database (tests).
async function connectDB(uri) {
  if (!uri) {
    throw new Error('MongoDB connection string is missing. Check your .env file.');
  }
  await mongoose.connect(uri);
  // The name is printed so it is always clear which database this run is using (dev, test or live).
  console.log(`MongoDB connected (database: "${mongoose.connection.name}")`);
}

module.exports = connectDB;
