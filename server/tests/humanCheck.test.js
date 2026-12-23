const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
require('./authHelper'); // sets the made-up secrets
const app = require('../src/app');
const createHumanCheck = require('../src/middleware/requireHumanCheck');
const createApiLimiter = require('../src/middleware/apiLimiter');
const { makePuzzle, isSolved, startsWithZeroBits } = require('../src/utils/humanCheck');
const { HUMAN_CHECK_MINUTES } = require('../src/config/constants');

// What the browser does (client/src/utils/humanCheck.js). No database is needed in this file.
function solve({ puzzle, bits }) {
  for (let n = 0; ; n += 1) {
    const answer = `${puzzle}.${n}`;
    if (startsWithZeroBits(crypto.createHash('sha256').update(answer).digest(), bits)) return answer;
  }
}

describe('the "are you human" puzzle', () => {
  test('1. a solved puzzle is accepted once', () => {
    const answer = solve(makePuzzle());
    expect(isSolved(answer)).toBe(true);
    expect(isSolved(answer)).toBe(false);
  });

  test('2. an unsolved, expired, home-made or broken answer is refused', () => {
    const puzzle = makePuzzle();
    const answer = solve(puzzle);
    let wrong = 0;
    while (startsWithZeroBits(crypto.createHash('sha256').update(`${puzzle.puzzle}.${wrong}`).digest(), puzzle.bits)) wrong += 1;
    expect(isSolved(`${puzzle.puzzle}.${wrong}`)).toBe(false);
    expect(isSolved(answer, Date.now() + (HUMAN_CHECK_MINUTES + 1) * 60 * 1000)).toBe(false);

    const [salt, expires, signature] = puzzle.puzzle.split('.');
    const longer = `${salt}.${Number(expires) + 1000}.${signature}`; // a later expiry: the signature no longer fits
    expect(isSolved(solve({ puzzle: longer, bits: puzzle.bits }))).toBe(false);
    for (const bad of [undefined, '', 'a.b.c.d', 'x'.repeat(500)]) expect(isSolved(bad)).toBe(false);
  });

  test('3. the route gives a puzzle, and a protected route needs it solved', async () => {
    const small = express();
    small.post('/login', createHumanCheck({ skipInTests: false }), (req, res) => res.json({ ok: true }));
    expect((await request(small).post('/login')).status).toBe(400);

    const { body } = await request(app).get('/api/human-check');
    const res = await request(small).post('/login').set('X-Human-Check', solve(body));
    expect(res.status).toBe(200);
  });
});

describe('limits', () => {
  test('4. too many requests of any kind from one address get a 429', async () => {
    const small = express();
    small.use(createApiLimiter({ max: 2, skipInTests: false }));
    small.get('/', (req, res) => res.json({}));
    await request(small).get('/');
    await request(small).get('/');
    expect((await request(small).get('/')).status).toBe(429);
  });

  test('5. a body over 100 kb is refused with 413, except on the two sheet routes', async () => {
    const big = { text: 'x'.repeat(200 * 1024) };
    expect((await request(app).post('/api/auth/login').send(big)).status).toBe(413);
    // These two read the body and then ask for a token.
    expect((await request(app).post('/api/problems/import').send(big)).status).toBe(401);
    expect((await request(app).post('/api/admin/sets').send(big)).status).toBe(401);
  });
});
