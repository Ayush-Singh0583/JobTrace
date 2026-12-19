const Problem = require('../models/Problem');
const ProblemSet = require('../models/ProblemSet');
const { TOPICS, LEVELS, PROBLEM_STATUSES, MAX_IMPORT_ROWS } = require('../config/constants');
const { countSolved, countAll, weakestTopics } = require('../utils/prep');
const { todayPlainDate } = require('../utils/plainDate');

// Every function below only touches the logged-in person's problems (req.user, set by requireAuth).
// A problem that belongs to someone else is answered with 404, the same as one that does not exist.

// Sends an error in our standard shape (same helper idea as driveController.js).
function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// A problem that came from a published set has source: { setId, itemId }. Only an admin's publish
// can set it, so it is removed from anything a user sends.
function withoutSource(body) {
  const clean = { ...body };
  delete clean.source;
  return clean;
}

// Adds the set's name to a problem's source (source.setId becomes { _id, name }), so the client can
// show "From: <set name>". If the set was deleted, setId is null and the problem simply has no tag.
const SET_NAME = { path: 'source.setId', select: 'name' };

// GET /api/problems?topic=graphs&level=hard&status=todo&set=<setId> -> newest first. All filters are optional.
// "set" means: only the problems that came from that problem set.
async function getProblems(req, res) {
  const filter = { user: req.user._id };

  if (req.query.topic) {
    if (!TOPICS.includes(req.query.topic)) {
      return sendError(res, 400, 'Topic must be one of: ' + TOPICS.join(', '));
    }
    filter.topic = req.query.topic;
  }

  if (req.query.level) {
    if (!LEVELS.includes(req.query.level)) {
      return sendError(res, 400, 'Level must be one of: ' + LEVELS.join(', '));
    }
    filter.level = req.query.level;
  }

  if (req.query.status) {
    if (!PROBLEM_STATUSES.includes(req.query.status)) {
      return sendError(res, 400, 'Status must be one of: ' + PROBLEM_STATUSES.join(', '));
    }
    filter.status = req.query.status;
  }

  if (req.query.set) {
    filter['source.setId'] = req.query.set; // a badly formed id becomes a 400 (CastError)
  }

  // -1 means descending: the most recently solved problem first. A "todo" problem has no date, so
  // those come last. For the same day (or no date) the lower sheet number comes first, which keeps
  // an imported sheet in its own order; after that, the newest entry first.
  const problems = await Problem.find(filter)
    .sort({ solvedOn: -1, number: 1, createdAt: -1 })
    .populate(SET_NAME);
  res.json(problems);
}

// GET /api/problems/sets -> the problem sets this user has problems from: [{ _id, name }].
// It fills the "set" filter on the Problems page.
async function getMySets(req, res) {
  const setIds = await Problem.distinct('source.setId', { user: req.user._id });
  const sets = await ProblemSet.find({ _id: { $in: setIds } }, 'name').sort({ name: 1 });
  res.json(sets);
}

// GET /api/problems/stats -> solved counts per topic and level, the weakest topics, and the
// totals of every problem (so the client can work out what is left).
// Shape: { totalSolved, byLevel: { easy, medium, hard },
//          byTopic: { arrays: { easy, medium, hard, total }, ... },
//          weakestTopics: [{ topic, score }],
//          all: { total, byLevel: { easy, medium, hard }, byTopic: { arrays: 13, ... } } }
// Everything except "all" counts only SOLVED problems. "all" counts every status.
async function getProblemStats(req, res) {
  const everyProblem = await Problem.find({ user: req.user._id });
  const problems = everyProblem.filter((problem) => problem.status === 'solved');
  const byTopic = countSolved(problems);

  const byLevel = {};
  for (const level of LEVELS) {
    byLevel[level] = 0;
  }
  for (const topic of TOPICS) {
    for (const level of LEVELS) {
      byLevel[level] += byTopic[topic][level];
    }
  }

  res.json({
    totalSolved: problems.length,
    byLevel,
    byTopic,
    // Included here so the dashboard card needs only one request.
    weakestTopics: weakestTopics(problems),
    all: countAll(everyProblem),
  });
}

// POST /api/problems -> log a problem. 201 means "created".
async function createProblem(req, res) {
  // The owner is set from the token. Whatever the request body says about "user" is overwritten.
  const problem = await Problem.create({ ...withoutSource(req.body), user: req.user._id });
  res.status(201).json(problem);
}

// PUT /api/problems/:id -> change a problem.
// We load the problem, apply the changes and save it, so every schema rule runs on the whole
// problem. (save() validates; the date rules need the status of the saved problem.)
async function updateProblem(req, res) {
  const problem = await Problem.findOne({ _id: req.params.id, user: req.user._id });
  if (!problem) {
    return sendError(res, 404, 'Problem not found');
  }

  const changes = withoutSource(req.body ?? {});
  problem.set({ ...changes, user: req.user._id }); // "user" is set again so the problem cannot be handed over
  // The date follows the status. A todo has none; moving a todo to solved or attempted gives it
  // today's date unless the request sent one. (An explicit null is left alone: it is an error.)
  if (problem.status === 'todo') {
    problem.solvedOn = undefined;
  } else if (!problem.solvedOn && changes.solvedOn === undefined) {
    problem.solvedOn = todayPlainDate();
  }

  await problem.save();
  await problem.populate(SET_NAME); // keep the "From: set" name in the answer
  res.json(problem);
}

// PATCH /api/problems/:id/status with { status: 'solved' } or { status: 'todo' }.
// This is what the Done checkbox calls. Solved -> the date becomes today (an already solved
// problem keeps its date). Todo -> the date is removed.
async function updateProblemStatus(req, res) {
  const status = req.body?.status;
  if (status !== 'solved' && status !== 'todo') {
    return sendError(res, 400, "Status must be 'solved' or 'todo'");
  }

  const problem = await Problem.findOne({ _id: req.params.id, user: req.user._id });
  if (!problem) {
    return sendError(res, 404, 'Problem not found');
  }

  const wasSolved = problem.status === 'solved'; // check this before the status changes
  problem.status = status;
  if (status === 'todo') {
    problem.solvedOn = undefined;
  } else if (!wasSolved) {
    problem.solvedOn = todayPlainDate();
  }

  await problem.save();
  await problem.populate(SET_NAME); // keep the "From: set" name in the answer
  res.json(problem);
}

// DELETE /api/problems/:id -> remove a problem. 204 means "done, nothing to send back".
async function deleteProblem(req, res) {
  const problem = await Problem.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!problem) {
    return sendError(res, 404, 'Problem not found');
  }
  res.status(204).send();
}

// POST /api/problems/import with { rows: [{ title, topic, level, ... }, ...] } (at most 500).
// The client has already turned the CSV into rows. Here every row is checked with the model:
//   - a title that is already in the log (any capital letters) is skipped, also if it
//     appears twice in the same upload
//   - a row that breaks a rule is reported in "errors" and the other rows still go in
// Answers { added, skipped, errors: [{ row, message }] }. "row" counts from 1, the first data row.
async function importProblems(req, res) {
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    return sendError(res, 400, 'Send { "rows": [...] } with at least one row');
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    return sendError(res, 400, `Too many rows: send at most ${MAX_IMPORT_ROWS} at a time`);
  }

  // The titles we already have, lower case, so "two sum" matches "Two Sum".
  // Only this person's own titles count: someone else having "Two Sum" does not make yours a duplicate.
  const existing = await Problem.find({ user: req.user._id }, 'title');
  const knownTitles = new Set(existing.map((problem) => problem.title.toLowerCase()));

  const toInsert = [];
  const errors = [];
  let skipped = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      errors.push({ row: i + 1, message: 'Row must be an object' });
      continue;
    }

    // Only these fields are taken from a row. The date is not one of them: a solved problem
    // gets today's date from the model, a todo gets none.
    const problem = new Problem({
      user: req.user._id,
      title: row.title,
      link: row.link,
      topic: row.topic,
      level: row.level,
      status: row.status,
      number: row.number,
      companies: row.companies,
      notes: row.notes,
    });

    // Same title as one we already have: skip it, nothing else about the row matters.
    const key = problem.title ? problem.title.toLowerCase() : '';
    if (key && knownTitles.has(key)) {
      skipped += 1;
      continue;
    }

    try {
      await problem.validate();
    } catch (err) {
      const messages = Object.values(err.errors ?? {}).map((e) => e.message);
      errors.push({ row: i + 1, message: messages.join('. ') || 'Row is not valid' });
      continue;
    }

    knownTitles.add(key);
    toInsert.push(problem);
  }

  if (toInsert.length > 0) {
    await Problem.insertMany(toInsert);
  }
  res.json({ added: toInsert.length, skipped, errors });
}

module.exports = {
  getProblems,
  getProblemStats,
  getMySets,
  createProblem,
  importProblems,
  updateProblem,
  updateProblemStatus,
  deleteProblem,
};
