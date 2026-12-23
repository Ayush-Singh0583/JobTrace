import test from 'node:test'
import assert from 'node:assert/strict'
import { toFormValues, toPayload, validate } from './driveValidation.js'
import { isAtOrAboveCap, needsCapConfirm } from './cap.js'

const drive = { company: ' Example ', role: 'Intern', applyDeadline: '2027-02-01', stage: 'applied', ctcLPA: 8 }

test('only a move into Applied at or above 8 LPA needs confirmation', () => {
  assert.equal(needsCapConfirm(isAtOrAboveCap('7.99'), 'interested', 'applied'), false)
  assert.equal(needsCapConfirm(isAtOrAboveCap('8'), undefined, 'applied'), true)
  assert.equal(needsCapConfirm(true, 'interested', 'test'), false)
  assert.equal(needsCapConfirm(true, 'applied', 'applied'), false)
})

test('confirmation is a one-time answer, never a saved form value', () => {
  const values = toFormValues({ ...drive, confirmAboveCap: true })
  assert.equal(values.ctcLPA, '8')
  assert.equal(toPayload(values).company, 'Example')
  assert.equal(toPayload(values).stipendPerMonth, null)
  assert.ok(!('confirmAboveCap' in toPayload(values)))
  assert.equal(toPayload(values, true).confirmAboveCap, true)
})

test('drive form checks required fields, pay and links', () => {
  assert.deepEqual(validate(toFormValues(drive)), {})
  const errors = validate({ ...toFormValues(), ctcLPA: '101', stipendPerMonth: '-1', link: 'bad' })
  assert.deepEqual(Object.keys(errors).sort(), ['applyDeadline', 'company', 'ctcLPA', 'link', 'role', 'stipendPerMonth'])
})
