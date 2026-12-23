// "Today" is the calendar day in India, wherever the server runs. (Render's computers use UTC, where a new
// day starts 5 and a half hours later.) No database is needed.
const mongoose = require('mongoose');
const { todayPlainDate, daysUntil } = require('../src/utils/plainDate');
const { isDeadlinePassed } = require('../src/utils/applyRules');
const Problem = require('../src/models/Problem');

// In India a new day starts at 18:30 UTC.
const LAST_MINUTE = new Date('2026-12-20T18:29:00Z'); // 20 December, 23:59 in India
const MIDNIGHT = new Date('2026-12-20T18:30:00Z'); // 21 December, 00:00 in India

describe('the day in India', () => {
  test('1. today is the day in India, stored like every plain date: as midnight UTC', () => {
    expect(todayPlainDate(LAST_MINUTE).toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(todayPlainDate(MIDNIGHT).toISOString()).toBe('2026-12-21T00:00:00.000Z');
  });

  test('2. a deadline closes at midnight in India, not at 05:30 the next morning', () => {
    const deadline = new Date('2026-12-20');
    expect(isDeadlinePassed(deadline, LAST_MINUTE)).toBe(false);
    expect(isDeadlinePassed(deadline, MIDNIGHT)).toBe(true);
  });

  test('3. the days until a date are counted from the day in India', () => {
    expect(daysUntil('2026-12-21', LAST_MINUTE)).toBe(1);
    expect(daysUntil('2026-12-21', MIDNIGHT)).toBe(0);
    expect(daysUntil('2026-12-20', MIDNIGHT)).toBe(-1);
  });

  test('4. a problem solved just after midnight gets the new day as its date, and the day after is the future', async () => {
    jest.useFakeTimers({ now: MIDNIGHT });
    try {
      const solved = { user: new mongoose.Types.ObjectId(), title: 'Two Sum', topic: 'arrays', level: 'easy' };
      expect(new Problem(solved).solvedOn.toISOString()).toBe('2026-12-21T00:00:00.000Z');
      await expect(new Problem({ ...solved, solvedOn: '2026-12-21' }).validate()).resolves.toBeUndefined();
      await expect(new Problem({ ...solved, solvedOn: '2026-12-22' }).validate()).rejects.toThrow(/future/);
    } finally {
      jest.useRealTimers();
    }
  });
});
