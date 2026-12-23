import test from 'node:test'
import assert from 'node:assert/strict'
import { daysUntil, todayInputValue } from './format.js'

test('the date field and countdown roll over at midnight in India', () => {
  const before = new Date('2026-12-31T18:29:59.999Z')
  const midnight = new Date('2026-12-31T18:30:00.000Z')
  assert.equal(todayInputValue(before), '2026-12-31')
  assert.equal(todayInputValue(midnight), '2027-01-01')
  assert.equal(daysUntil('2027-01-01T00:00:00.000Z', before), 1)
  assert.equal(daysUntil('2027-01-01T00:00:00.000Z', midnight), 0)
  assert.equal(daysUntil('2026-12-31', midnight), -1)
})

test('a leap day counts as one calendar day', () => {
  const now = new Date('2028-02-28T18:30:00.000Z')
  assert.equal(todayInputValue(now), '2028-02-29')
  assert.equal(daysUntil('2028-03-01', now), 1)
})
