import test from 'node:test'
import assert from 'node:assert/strict'
import { toFormValues, toPayload, validate } from './campusDriveValidation.js'

const drive = { company: 'Example', role: 'Engineer', applyDeadline: '2027-01-01' }

test('no branch restriction is sent as an empty array, selected codes stay in list order', () => {
  const values = toFormValues(drive)
  assert.deepEqual(validate(values), {})
  assert.deepEqual(toPayload(values).eligibility, { branches: [], minCgpa: null })
  const limited = { ...values, branches: ['ISE', 'CSE'], minCgpa: '8.5' }
  assert.deepEqual(toPayload(limited).eligibility, { branches: ['CSE', 'ISE'], minCgpa: 8.5 })
  assert.ok(validate({ ...limited, minCgpa: '11' })['eligibility.minCgpa'])
})

test('legacy restrictions cannot silently become open to everyone', () => {
  for (const branches of [['Old name'], ['CSE', 'Old name'], 'Info Sci']) {
    const values = toFormValues({ ...drive, eligibility: { branches } })
    assert.ok(validate(values)['eligibility.branches'])
    assert.deepEqual(validate({ ...values, branches: ['ISE'] }), {})
    assert.deepEqual(validate({ ...values, branches: [] }), {})
  }
})
