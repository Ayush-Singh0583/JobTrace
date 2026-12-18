const mongoose = require('mongoose');
const { TOPICS, LEVELS, PROBLEM_STATUSES } = require('../config/constants');

// True when the date is today or earlier. "Today" ends at 23:59:59 in the server's local time,
// so a student can log a problem on the day they solved it, whatever the time.
function isNotInFuture(date) {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return date <= endOfToday;
}

// One DSA problem the student practised. The text in [brackets] is the message the user sees
// when a rule is broken (same idea as models/Drive.js).
const problemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [2, 'Title must be at least 2 characters'],
      maxlength: [120, 'Title must be at most 120 characters'],
    },
    link: {
      type: String,
      trim: true,
      match: [/^https?:\/\//, 'Link must start with http:// or https://'],
    },
    // Without a topic a problem could not be counted, so topic is required.
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      enum: { values: TOPICS, message: 'Topic must be one of: ' + TOPICS.join(', ') },
    },
    level: {
      type: String,
      required: [true, 'Level is required'],
      enum: { values: LEVELS, message: 'Level must be one of: ' + LEVELS.join(', ') },
    },
    status: {
      type: String,
      enum: {
        values: PROBLEM_STATUSES,
        message: 'Status must be one of: ' + PROBLEM_STATUSES.join(', '),
      },
      default: 'solved',
    },
    // Date.now (without brackets) is a function: Mongoose calls it for every new problem.
    // With Date.now() every problem would get the time the server started.
    // required + default: leaving it out gives today's date, but sending null is an error.
    solvedOn: {
      type: Date,
      required: [true, 'Solved date is required'],
      default: Date.now,
      cast: 'Solved date must be a valid date',
      validate: {
        validator: isNotInFuture,
        message: 'Solved date cannot be in the future',
      },
    },
    minutesTaken: {
      type: Number,
      cast: 'Minutes must be a number',
      min: [1, 'Minutes must be at least 1'],
      max: [300, 'Minutes must be at most 300'],
      validate: {
        // 12 is fine, 12.5 is not. "value == null" lets an empty value (null) through, because
        // minutesTaken is optional and the form sends null when the box is empty. Mongoose
        // runs custom validators on null too, so without this check null would be rejected.
        validator: (value) => value == null || Number.isInteger(value),
        message: 'Minutes must be a whole number',
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Problem', problemSchema);
