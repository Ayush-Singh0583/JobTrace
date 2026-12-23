const Profile = require('../models/Profile');
const { PROFILE_FIELDS, isProfileComplete } = require('../utils/applyRules');

// The student's own profile (see models/Profile.js). Only the logged-in student can read or change it.

// GET /api/profile -> { profile, email, isComplete }. profile is null until the student saves one.
// The email is the account's email, shown for information: it is not part of the profile and cannot be set here.
async function getProfile(req, res) {
  const profile = await Profile.findOne({ user: req.user._id });
  res.json({ profile, email: req.user.email, isComplete: isProfileComplete(profile) });
}

// PUT /api/profile -> save the profile. Every field is required. Anything else in the body
// (email, user, ...) is ignored.
async function saveProfile(req, res) {
  const profile = (await Profile.findOne({ user: req.user._id })) || new Profile({ user: req.user._id });
  for (const field of PROFILE_FIELDS) {
    profile[field] = req.body?.[field];
  }
  await profile.save(); // checks every rule on the whole profile
  res.json({ profile, email: req.user.email, isComplete: true });
}

module.exports = { getProfile, saveProfile };
