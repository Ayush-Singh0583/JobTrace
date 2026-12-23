const mongoose = require('mongoose');
const { TOPICS, LEVELS, MAX_SET_ITEMS } = require('../config/constants');

// One question inside a set. It has the same fields a user's problem has, without status or dates:
// the admin decides WHAT to practise, each user keeps their own progress in their own copy.
// Mongoose gives every item its own _id. That id is what publishing uses to know "this user already
// got this item" (it is saved on the user's problem as source.itemId).
const itemSchema = new mongoose.Schema({
  number: {
    type: Number,
    cast: 'Number must be a number',
    min: [1, 'Number must be at least 1'],
    validate: {
      validator: (value) => value == null || Number.isInteger(value),
      message: 'Number must be a whole number',
    },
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
  companies: {
    type: String,
    trim: true,
    maxlength: [300, 'Companies must be at most 300 characters'],
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes must be at most 500 characters'],
  },
});

// A problem set, for example "Top 80 DSA". Created and published by an admin.
const problemSetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
    },
    // Users only receive a set once it is published. Unpublishing does not take anything back
    // from users: they keep their copies.
    isPublished: { type: Boolean, default: false },
    // When true (and published), every NEW account gets this set when it registers.
    autoAssignNewUsers: { type: Boolean, default: false },
    publishedAt: Date,
    // The last publish: how far it is and what it did. Publishing goes on in the background
    // (utils/publishSet.js), and the admin's page reads the progress from here. Missing = never published.
    publishJob: {
      type: new mongoose.Schema(
        {
          status: { type: String, enum: ['running', 'done', 'failed'] },
          usersTotal: Number,
          usersDone: Number,
          added: Number,
          skipped: Number,
        },
        { _id: false }
      ),
    },
    items: {
      type: [itemSchema],
      validate: [
        {
          validator: (items) => items.length <= MAX_SET_ITEMS,
          message: `A set can have at most ${MAX_SET_ITEMS} items`,
        },
        {
          // Two items with the same title would collapse into one problem for the user, so no.
          validator: (items) => new Set(items.map((i) => i.title.trim().toLowerCase())).size === items.length,
          message: 'Two items have the same title',
        },
      ],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProblemSet', problemSetSchema);
