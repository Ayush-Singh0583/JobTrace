const mongoose = require('mongoose');
const { TOPICS, LEVELS, PROBLEM_STATUSES } = require('../config/constants');
const { todayPlainDate, daysUntil } = require('../utils/plainDate');

// True when the date is today (in India) or earlier.
function isNotInFuture(date) {
  return daysUntil(date) <= 0;
}

// A "todo" problem has not been done yet, so it has no date. Every other status needs one.
function needsDate() {
  return this.status !== 'todo';
}

// A new problem gets today's date, unless it is a "todo" (then it gets none).
function defaultDate() {
  return this.status === 'todo' ? undefined : todayPlainDate();
}

// One DSA problem the student practised. The text in [brackets] is the message the user sees
// when a rule is broken (same idea as models/Drive.js).
const problemSchema = new mongoose.Schema(
  {
    // Whose problem this is. Every query in problemController filters by it.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
      index: true,
    },
    // Set only when the problem came from a published problem set (see ProblemSet and publishSet.js).
    // Users cannot set it: the controllers drop it from every request body.
    source: {
      setId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProblemSet' },
      itemId: { type: mongoose.Schema.Types.ObjectId },
    },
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
      required: [true, 'Status is required'], // so it cannot be emptied later (a new problem gets the default)
      enum: {
        values: PROBLEM_STATUSES,
        message: 'Status must be one of: ' + PROBLEM_STATUSES.join(', '),
      },
      default: 'solved',
    },
    // The day it was solved (or attempted). A "todo" problem has no date yet, so the date is
    // required for every other status. These two are functions because Mongoose calls them
    // for each problem; "this" is the problem being saved. (With Date.now() in the default,
    // every problem would get the time the server started.) Leaving the date out gives today's
    // date, but sending null is an error.
    solvedOn: {
      type: Date,
      required: [needsDate, 'Solved date is required'],
      default: defaultDate,
      cast: 'Solved date must be a valid date',
      validate: {
        validator: isNotInFuture,
        message: 'Solved date cannot be in the future',
      },
    },
    // The problem's number in the student's sheet (the "#" column). Optional.
    number: {
      type: Number,
      cast: 'Number must be a number',
      min: [1, 'Number must be at least 1'],
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: 'Number must be a whole number',
      },
    },
    // Companies that asked this problem, as free text. Optional.
    companies: {
      type: String,
      trim: true,
      maxlength: [300, 'Companies must be at most 300 characters'],
    },
    // Free text for the student's own remarks. Optional.
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes must be at most 500 characters'],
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

// One copy of a set item per user. This is what makes publishing twice safe: the second time, the
// copies a user already has are rejected by this index, and so nothing is duplicated or reset.
// "partial" means problems without a source (the ones the user logged) are not in the index.
problemSchema.index(
  { user: 1, 'source.itemId': 1 },
  { unique: true, partialFilterExpression: { 'source.itemId': { $exists: true } } }
);

// For the admin's statistics of a set: all copies of one set, over all users.
problemSchema.index({ 'source.setId': 1 }, { partialFilterExpression: { 'source.setId': { $exists: true } } });

module.exports = mongoose.model('Problem', problemSchema);
