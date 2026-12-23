import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyValues, toFormValues, toPayload, validate } from './problemValidation.js'
import { todayInputValue } from './format.js'

const good = { ...emptyValues(), title: ' Two Sum ', level: 'easy', topic: 'arrays' }

test('new problems use today, to-do problems omit the date', () => {
  assert.equal(good.solvedOn, todayInputValue())
  assert.deepEqual(validate(good), {})
  const todo = { ...good, status: 'todo', solvedOn: '' }
  assert.deepEqual(validate(todo), {})
  assert.ok(!('solvedOn' in toPayload(todo)))
  assert.equal(toPayload(todo).title, 'Two Sum')
  assert.equal(toPayload(todo).minutesTaken, null)
})

test('form numbers and dates round-trip through API values', () => {
  const values = toFormValues({ ...good, number: 5, minutesTaken: 300, solvedOn: '2025-04-01T00:00:00.000Z' })
  assert.equal(values.number, '5')
  assert.equal(values.solvedOn, '2025-04-01')
  assert.equal(toPayload(values).minutesTaken, 300)
  assert.deepEqual(validate(values), {})
})

test('invalid dates and non-whole or out-of-range minutes are rejected', () => {
  for (const solvedOn of ['', '9999-12-31']) assert.ok(validate({ ...good, solvedOn }).solvedOn)
  for (const minutesTaken of ['-1', '0', '1.5', '301']) assert.ok(validate({ ...good, minutesTaken }).minutesTaken)
})
