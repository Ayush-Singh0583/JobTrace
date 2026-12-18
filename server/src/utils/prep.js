const { TOPICS, LEVELS } = require('../config/constants');

// Points for one solved problem. A hard problem shows more skill, so it is worth more.
const POINTS = { easy: 1, medium: 2, hard: 3 };

const DAY = 24 * 60 * 60 * 1000;

// Counts SOLVED problems for every topic, split by level.
// Result: { arrays: { easy: 2, medium: 1, hard: 0, total: 3 }, strings: { ... }, ... }
// Every topic is always in the result (with zeros), so callers never need to check for a missing one.
// Problems with status "attempted" are skipped: trying a problem is not the same as knowing it.
function countSolved(problems) {
  const counts = {};
  for (const topic of TOPICS) {
    counts[topic] = { total: 0 };
    for (const level of LEVELS) {
      counts[topic][level] = 0;
    }
  }

  for (const problem of problems) {
    if (problem.status !== 'solved') continue;
    const row = counts[problem.topic];
    if (!row) continue; // a topic we do not know: ignore it
    row[problem.level] += 1;
    row.total += 1;
  }

  return counts;
}

// Counts EVERY problem (solved, attempted and todo) in total, per level and per topic.
// The practice overview sets this against the solved counts to show what is left.
// Result: { total: 80, byLevel: { easy: 18, medium: 48, hard: 14 }, byTopic: { arrays: 13, ... } }
function countAll(problems) {
  const byLevel = {};
  for (const level of LEVELS) {
    byLevel[level] = 0;
  }
  const byTopic = {};
  for (const topic of TOPICS) {
    byTopic[topic] = 0;
  }

  for (const problem of problems) {
    if (problem.level in byLevel) byLevel[problem.level] += 1;
    if (problem.topic in byTopic) byTopic[problem.topic] += 1;
  }

  return { total: problems.length, byLevel, byTopic };
}

// The topics the student should practise next: the n weakest, weakest first.
//   score of a topic = easy solved x1 + medium solved x2 + hard solved x3
// A topic with nothing solved has score 0, so it sorts to the front. After those come
// the lowest scores. If two topics have the same score, the one earlier in TOPICS comes first
// (Array sort is stable: equal items keep their original order).
// Returns an array like [{ topic: 'graphs', score: 0 }, { topic: 'dp', score: 1 }, ...]
function weakestTopics(problems, n = 3) {
  const counts = countSolved(problems);

  const scored = TOPICS.map((topic) => {
    let score = 0;
    for (const level of LEVELS) {
      score += counts[topic][level] * POINTS[level];
    }
    return { topic, score };
  });

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, n);
}

// Whole calendar days from today until the given date: 0 = today, 1 = tomorrow, negative = passed.
// We compare plain dates (year, month, day), so the time of day never changes the answer.
// "Today" uses the server's local date; the saved date is a plain date stored as midnight UTC.
function daysUntil(date) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date);
  const targetUtc = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  return Math.round((targetUtc - todayUtc) / DAY);
}

module.exports = { countSolved, countAll, weakestTopics, daysUntil };
