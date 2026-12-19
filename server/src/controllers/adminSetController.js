const mongoose = require('mongoose');
const ProblemSet = require('../models/ProblemSet');
const Problem = require('../models/Problem');
const User = require('../models/User');
const { publishSetToAllUsers } = require('../utils/publishSet');
const { MAX_SET_ITEMS, SET_STATS_TOP_COUNT } = require('../config/constants');

// What the admin panel can do with problem sets. Everything here is about SETS and TOTALS.
// There is no function that lists a user, a user's drives or a user's problems: the stats below
// only ever return counts.

function sendError(res, status, message, details = null) {
  return res.status(status).json({ error: { message, details } });
}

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
function itemProblem(item) {
  const probe = new ProblemSet({ name: 'probe', items: [item] });
  const err = probe.validateSync();
  if (!err) return '';
  const key = Object.keys(err.errors).find((k) => k.startsWith('items.'));
  return key ? err.errors[key].message : err.message;
}

// Loads a set, or sends 404. Returns null when it already answered.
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

function titleKey(title) {
  return String(title).trim().toLowerCase();
}

// GET /api/admin/overview -> totals only: { users, sets, publishedSets }
async function getOverview(req, res) {
  const [users, sets, publishedSets] = await Promise.all([
    User.countDocuments(),
    ProblemSet.countDocuments(),
    ProblemSet.countDocuments({ isPublished: true }),
  ]);
  res.json({ users, sets, publishedSets });
}

// GET /api/admin/sets -> every set, without its items (just how many it has)
async function listSets(req, res) {
  const sets = await ProblemSet.aggregate([
    { $sort: { createdAt: -1 } },
    {
      $project: {
        name: 1,
        description: 1,
        isPublished: 1,
        autoAssignNewUsers: 1,
        publishedAt: 1,
        createdAt: 1,
        itemCount: { $size: '$items' },
      },
    },
  ]);
  res.json(sets);
}

// POST /api/admin/sets  { name, description, autoAssignNewUsers, items: [...] } -> 201 { set, errors }
// The items come from the CSV the admin uploaded (the browser reads it, like the user import).
// An item that breaks a rule is left out and reported as { row, message }, so one bad row does not
// stop the rest. The set starts unpublished.
async function createSet(req, res) {
  const { name, description, autoAssignNewUsers, items } = req.body ?? {};
  if (items !== undefined && !Array.isArray(items)) {
    return sendError(res, 400, 'items must be a list');
  }
  const rawItems = items ?? [];
  if (rawItems.length > MAX_SET_ITEMS) {
    return sendError(res, 400, `A set can have at most ${MAX_SET_ITEMS} items`);
  }

  const taken = await ProblemSet.findOne({ name: String(name ?? '').trim() }).collation({ locale: 'en', strength: 2 });
  if (taken) {
    return sendError(res, 409, 'A set with this name already exists', { name: 'A set with this name already exists' });
  }

  const good = [];
  const errors = [];
  const seen = new Set();
  rawItems.forEach((raw, index) => {
    const row = index + 1;
    if (!raw || typeof raw !== 'object') {
      errors.push({ row, message: 'This row is not valid' });
      return;
    }
    const item = pickItem(raw);
    const problem = itemProblem(item);
    if (problem) {
      errors.push({ row, message: problem });
    } else if (seen.has(titleKey(item.title))) {
      errors.push({ row, message: 'Two items have the same title' });
    } else {
      seen.add(titleKey(item.title));
      good.push(item);
    }
  });

  // Validation errors of the name or description come back as a normal 400 (errorHandler).
  const set = await ProblemSet.create({ name, description, autoAssignNewUsers: autoAssignNewUsers === true, items: good });
  res.status(201).json({ set, errors });
}

// GET /api/admin/sets/:id -> the set with all its items, and how many users exist
// (the publish button shows that number: "this reaches N users").
async function getSet(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  const usersTotal = await User.countDocuments();
  res.json({ ...set.toJSON(), usersTotal });
}

// PUT /api/admin/sets/:id  { name, description, autoAssignNewUsers }
async function updateSet(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  const { name, description, autoAssignNewUsers } = req.body ?? {};

  if (name !== undefined) {
    const taken = await ProblemSet.findOne({ name: String(name).trim(), _id: { $ne: set._id } }).collation({
      locale: 'en',
      strength: 2,
    });
    if (taken) {
      return sendError(res, 409, 'A set with this name already exists', { name: 'A set with this name already exists' });
    }
    set.name = name;
  }
  if (description !== undefined) set.description = description;
  if (autoAssignNewUsers !== undefined) set.autoAssignNewUsers = autoAssignNewUsers === true;

  await set.save();
  res.json(set);
}

// DELETE /api/admin/sets/:id -> only when the set is NOT published. Users who got the set keep
// their problems (they are theirs now).
async function deleteSet(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  if (set.isPublished) {
    return sendError(res, 409, 'Unpublish the set before deleting it');
  }
  await set.deleteOne();
  res.status(204).send();
}

// POST /api/admin/sets/:id/items  { title, topic, level, ... } -> 201 the new item
async function addItem(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  if (set.items.length >= MAX_SET_ITEMS) {
    return sendError(res, 400, `A set can have at most ${MAX_SET_ITEMS} items`);
  }

  const item = pickItem(req.body ?? {});
  const problem = itemProblem(item);
  if (problem) {
    return sendError(res, 400, problem);
  }
  if (set.items.some((i) => titleKey(i.title) === titleKey(item.title))) {
    return sendError(res, 409, 'This set already has an item with that title');
  }

  set.items.push(item);
  await set.save();
  res.status(201).json(set.items[set.items.length - 1]);
}

// Finds one item of a set, or sends 404. Returns null when it already answered.
function findItem(set, req, res) {
  const item = mongoose.isValidObjectId(req.params.itemId) ? set.items.id(req.params.itemId) : null;
  if (!item) {
    sendError(res, 404, 'Item not found');
    return null;
  }
  return item;
}

// PUT /api/admin/sets/:id/items/:itemId -> change an item.
// This changes the set only. Problems that users already received keep what they were given.
async function updateItem(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  const item = findItem(set, req, res);
  if (!item) return;

  // Fields sent as "" or null are cleared (the form sends them when a box is emptied).
  const body = req.body ?? {};
  const changes = pickItem(body);
  const merged = {};
  for (const field of ITEM_FIELDS) {
    merged[field] = field in body ? changes[field] : item[field];
  }
  const problem = itemProblem(pickItem(merged));
  if (problem) {
    return sendError(res, 400, problem);
  }
  if (set.items.some((i) => !i._id.equals(item._id) && titleKey(i.title) === titleKey(merged.title))) {
    return sendError(res, 409, 'This set already has an item with that title');
  }

  for (const field of ITEM_FIELDS) {
    item[field] = merged[field];
  }
  await set.save();
  res.json(item);
}

// DELETE /api/admin/sets/:id/items/:itemId -> 204. Users keep the copies they already have.
async function deleteItem(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  const item = findItem(set, req, res);
  if (!item) return;
  set.items.pull(item._id);
  await set.save();
  res.status(204).send();
}

// POST /api/admin/sets/:id/publish -> gives the set to every user. Safe to press again: only the
// items a user does not have yet are added. Answers { users, added, skipped }.
async function publishSet(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  if (set.items.length === 0) {
    return sendError(res, 400, 'Add at least one item before publishing');
  }

  if (!set.isPublished) {
    set.isPublished = true;
    set.publishedAt = new Date();
    await set.save();
  }
  const result = await publishSetToAllUsers(set);
  res.json({ ...result, set });
}

// POST /api/admin/sets/:id/unpublish -> new accounts stop receiving it. Nothing is taken from users.
async function unpublishSet(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  set.isPublished = false;
  await set.save();
  res.json(set);
}

// GET /api/admin/sets/:id/stats -> COUNTS ONLY, no names, emails or ids of users:
//   usersAssigned        how many users hold at least one problem from this set
//   averageSolvedPercent the average, over those users, of "solved / problems they hold from it"
//   mostSolved, leastSolved   the 5 items solved by the most / fewest users, with a count
async function getSetStats(req, res) {
  const set = await findSet(req, res);
  if (!set) return;

  const perUser = await Problem.aggregate([
    { $match: { 'source.setId': set._id } },
    {
      $group: {
        _id: '$user',
        total: { $sum: 1 },
        solved: { $sum: { $cond: [{ $eq: ['$status', 'solved'] }, 1, 0] } },
      },
    },
  ]);
  const usersAssigned = perUser.length;
  const averageSolvedPercent =
    usersAssigned === 0
      ? 0
      : Math.round((perUser.reduce((sum, u) => sum + u.solved / u.total, 0) / usersAssigned) * 100);

  const perItem = await Problem.aggregate([
    { $match: { 'source.setId': set._id } },
    {
      $group: {
        _id: '$source.itemId',
        solved: { $sum: { $cond: [{ $eq: ['$status', 'solved'] }, 1, 0] } },
      },
    },
  ]);
  const solvedByItem = new Map(perItem.map((row) => [String(row._id), row.solved]));
  // Items nobody has yet count as 0. Items removed from the set are not listed.
  const rows = set.items.map((item) => ({
    itemId: item._id,
    number: item.number ?? null,
    title: item.title,
    solvedBy: solvedByItem.get(String(item._id)) ?? 0,
  }));
  const byMost = [...rows].sort((a, b) => b.solvedBy - a.solvedBy || (a.number ?? 0) - (b.number ?? 0));
  const byLeast = [...rows].sort((a, b) => a.solvedBy - b.solvedBy || (a.number ?? 0) - (b.number ?? 0));

  res.json({
    usersAssigned,
    averageSolvedPercent,
    mostSolved: byMost.slice(0, SET_STATS_TOP_COUNT),
    leastSolved: byLeast.slice(0, SET_STATS_TOP_COUNT),
  });
}

module.exports = {
  getOverview,
  listSets,
  createSet,
  getSet,
  updateSet,
  deleteSet,
  addItem,
  updateItem,
  deleteItem,
  publishSet,
  unpublishSet,
  getSetStats,
};
