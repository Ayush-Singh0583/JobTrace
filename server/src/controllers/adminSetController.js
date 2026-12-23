const ProblemSet = require('../models/ProblemSet');
const Problem = require('../models/Problem');
const User = require('../models/User');
const { startPublishJob, runPublishJob } = require('../utils/publishSet');
const { MAX_SET_ITEMS, SET_STATS_TOP_COUNT } = require('../config/constants');
const sendError = require('../utils/sendError');
const { pickItem, itemProblem, titleKey, findSet } = require('../utils/setItems');

// What the admin panel can do with problem sets (the questions inside one: adminSetItemController.js).
// Everything here is about SETS and TOTALS.
// There is no function that lists a user, a user's drives or a user's problems: the stats below
// only ever return counts.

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
  for (const [index, raw] of rawItems.entries()) {
    const row = index + 1;
    if (!raw || typeof raw !== 'object') {
      errors.push({ row, message: 'This row is not valid' });
      continue;
    }
    const item = pickItem(raw);
    const problem = await itemProblem(item);
    if (problem) {
      errors.push({ row, message: problem });
    } else if (seen.has(titleKey(item.title))) {
      errors.push({ row, message: 'Two items have the same title' });
    } else {
      seen.add(titleKey(item.title));
      good.push(item);
    }
  }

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

// POST /api/admin/sets/:id/publish -> gives the set to every user. Safe to press again: only the
// items a user does not have yet are added. Answers 202 ("accepted") with { set } at once and goes on in
// the background: set.publishJob has the progress (GET /api/admin/sets/:id sends it too).
async function publishSet(req, res) {
  const found = await findSet(req, res);
  if (!found) return;
  if (found.items.length === 0) {
    return sendError(res, 400, 'Add at least one item before publishing');
  }

  const set = await startPublishJob(found);
  if (!set) {
    return sendError(res, 409, 'This set is being published right now');
  }
  res.status(202).json({ set });
  runPublishJob(set); // on purpose without "await": the answer is already on its way
}

// POST /api/admin/sets/:id/unpublish -> new accounts stop receiving it. Nothing is taken from users.
async function unpublishSet(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  if (set.publishJob?.status === 'running') {
    return sendError(res, 409, 'This set is being published right now. Wait until it is done.');
  }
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
  listSets,
  createSet,
  getSet,
  updateSet,
  deleteSet,
  publishSet,
  unpublishSet,
  getSetStats,
};
