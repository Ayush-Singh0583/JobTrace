const Problem = require('../models/Problem');
const { TOPICS, LEVELS } = require('../config/constants');
const { countSolved, weakestTopics } = require('../utils/prep');

// Sends an error in our standard shape (same helper idea as driveController.js).
function sendError(res, status, message) {
  return res.status(status).json({ error: { message, details: null } });
}

// GET /api/problems?topic=graphs&level=hard -> newest first. Both filters are optional.
async function getProblems(req, res) {
  const filter = {};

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

  // -1 means descending: the most recently solved problem first, and for the same day, the newest entry.
  const problems = await Problem.find(filter).sort({ solvedOn: -1, createdAt: -1 });
  res.json(problems);
}

// GET /api/problems/stats -> solved counts per topic and level, plus the weakest topics.
// Shape: { totalSolved, byLevel: { easy, medium, hard },
//          byTopic: { arrays: { easy, medium, hard, total }, ... }, weakestTopics: [{ topic, score }] }
async function getProblemStats(req, res) {
  const problems = await Problem.find({ status: 'solved' });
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
  });
}

// POST /api/problems -> log a problem. 201 means "created".
async function createProblem(req, res) {
  const problem = await Problem.create(req.body);
  res.status(201).json(problem);
}

// PUT /api/problems/:id -> change a problem. runValidators applies the schema rules on updates too.
async function updateProblem(req, res) {
  const problem = await Problem.findByIdAndUpdate(req.params.id, req.body ?? {}, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!problem) {
    return sendError(res, 404, 'Problem not found');
  }
  res.json(problem);
}

// DELETE /api/problems/:id -> remove a problem. 204 means "done, nothing to send back".
async function deleteProblem(req, res) {
  const problem = await Problem.findByIdAndDelete(req.params.id);
  if (!problem) {
    return sendError(res, 404, 'Problem not found');
  }
  res.status(204).send();
}

module.exports = { getProblems, getProblemStats, createProblem, updateProblem, deleteProblem };
