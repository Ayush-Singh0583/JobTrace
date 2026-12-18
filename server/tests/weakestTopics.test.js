// Pure function tests: no database and no server, so these run instantly and offline.
const { weakestTopics, countSolved } = require('../src/utils/prep');
const { TOPICS } = require('../src/config/constants');

// A problem object with only the fields the function reads.
function problem(topic, level, status = 'solved') {
  return { topic, level, status };
}

describe('weakestTopics', () => {
  test('1. with no problems at all, returns the first 3 topics in list order, all with score 0', () => {
    const result = weakestTopics([]);

    expect(result).toEqual([
      { topic: 'arrays', score: 0 },
      { topic: 'strings', score: 0 },
      { topic: 'hashing', score: 0 },
    ]);
  });

  test('2. n changes how many topics come back, and a big n returns every topic', () => {
    expect(weakestTopics([], 5)).toHaveLength(5);
    expect(weakestTopics([], 100)).toHaveLength(TOPICS.length);
  });

  test('3. a topic with solved problems moves behind topics with none', () => {
    // arrays has a problem, so it is no longer the weakest.
    const result = weakestTopics([problem('arrays', 'easy')]);

    expect(result.map((r) => r.topic)).toEqual(['strings', 'hashing', 'two-pointers']);
  });

  test('4. score = easy x1 + medium x2 + hard x3', () => {
    const problems = [
      problem('arrays', 'easy'),
      problem('arrays', 'easy'),
      problem('arrays', 'medium'),
      problem('arrays', 'hard'),
    ];
    // 1 + 1 + 2 + 3 = 7. Asking for every topic lets us find arrays in the result.
    const arrays = weakestTopics(problems, TOPICS.length).find((r) => r.topic === 'arrays');

    expect(arrays.score).toBe(7);
  });

  test('5. mixed data: attempted problems do not count, and ties keep the list order', () => {
    // Every topic gets one solved easy problem (score 1) ...
    const problems = TOPICS.map((topic) => problem(topic, 'easy'));
    // ... except: graphs has nothing, dp has only an ATTEMPTED problem (so still nothing solved),
    // arrays has a hard one (3), strings has two mediums (4).
    const mixed = problems.filter((p) => p.topic !== 'graphs' && p.topic !== 'dp' && p.topic !== 'arrays' && p.topic !== 'strings');
    mixed.push(problem('dp', 'hard', 'attempted'));
    mixed.push(problem('arrays', 'hard'));
    mixed.push(problem('strings', 'medium'), problem('strings', 'medium'));

    const result = weakestTopics(mixed);

    // graphs (index 10) and dp (index 11) both score 0 and graphs comes first in TOPICS.
    // The third is the first topic with score 1 in list order: hashing.
    expect(result).toEqual([
      { topic: 'graphs', score: 0 },
      { topic: 'dp', score: 0 },
      { topic: 'hashing', score: 1 },
    ]);
  });

  test('6. problems with an unknown topic are ignored instead of crashing', () => {
    expect(() => weakestTopics([problem('quantum', 'easy')])).not.toThrow();
  });
});

describe('countSolved', () => {
  test('counts only solved problems, per topic and level, with zeros for the rest', () => {
    const counts = countSolved([
      problem('graphs', 'hard'),
      problem('graphs', 'hard'),
      problem('graphs', 'easy', 'attempted'),
    ]);

    expect(counts.graphs).toEqual({ easy: 0, medium: 0, hard: 2, total: 2 });
    expect(counts.arrays).toEqual({ easy: 0, medium: 0, hard: 0, total: 0 });
    expect(Object.keys(counts)).toEqual(TOPICS);
  });
});
