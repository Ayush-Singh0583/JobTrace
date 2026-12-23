const mongoose = require('mongoose');
const ProblemSet = require('../models/ProblemSet');
const sendError = require('./sendError');

// Small helpers for the two admin controllers that work on problem sets: adminSetController.js (the set
// itself) and adminSetItemController.js (the questions inside it).

// The fields of an item, taken one by one from a request (anything else in the body is ignored).
// An empty text from a CSV cell means "not given", so it is left out.
const ITEM_FIELDS = ['number', 'title', 'link', 'topic', 'level', 'companies', 'notes'];
function pickItem(raw) {
  const item = {};
  for (const field of ITEM_FIELDS) {
    const value = raw[field];
    if (value !== undefined && value !== null && value !== '') {
      item[field] = value;
    }
  }
  return item;
}

// Checks one item against the item rules. Returns the first problem as text, or '' when it is fine.
// The rules live in the ProblemSet model, so the item is tried out inside a set that is never saved.
async function itemProblem(item) {
  try {
    await new ProblemSet({ name: 'probe', items: [item] }).validate();
    return '';
  } catch (err) {
    const key = Object.keys(err.errors ?? {}).find((k) => k.startsWith('items.'));
    return key ? err.errors[key].message : err.message;
  }
}

// "  Two Sum " and "two sum" count as the same title.
function titleKey(title) {
  return String(title).trim().toLowerCase();
}

// Loads the set in the URL, or sends 400 or 404. Returns null when it already answered.
async function findSet(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    sendError(res, 400, 'Invalid set id');
    return null;
  }
  const set = await ProblemSet.findById(req.params.id);
  if (!set) {
    sendError(res, 404, 'Set not found');
    return null;
  }
  return set;
}

module.exports = { ITEM_FIELDS, pickItem, itemProblem, titleKey, findSet };
