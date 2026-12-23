import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_PROFILE, sharedFields, toFormValues, toPayload, validateProfile } from './profileValidation.js'

const good = {
  fullName: 'Asha Rao',
  usn: '1rv23is001',
  branch: 'ISE',
  phone: '9876543210',
  cgpa: '8.75',
  tenthPercent: '92.4',
  twelfthPercent: '88',
}

test('a complete, valid profile has no errors', () => {
  assert.deepEqual(validateProfile(good), {})
})

test('an empty form reports every field as required', () => {
  assert.deepEqual(Object.keys(validateProfile(EMPTY_PROFILE)).sort(), [
    'branch',
    'cgpa',
    'fullName',
    'phone',
    'tenthPercent',
    'twelfthPercent',
    'usn',
  ])
})

test('the phone must be a 10-digit Indian mobile number', () => {
  for (const phone of ['5876543210', '987654321', '98765432101', '98765 43210', 'abcdefghij']) {
    assert.ok(validateProfile({ ...good, phone }).phone, phone)
  }
  assert.equal(validateProfile({ ...good, phone: '6000000000' }).phone, undefined)
})

test('CGPA is 0 to 10 and percentages are 0 to 100, with at most 2 decimals', () => {
  assert.equal(validateProfile({ ...good, cgpa: '10' }).cgpa, undefined)
  assert.equal(validateProfile({ ...good, cgpa: '0' }).cgpa, undefined)
  assert.match(validateProfile({ ...good, cgpa: '10.01' }).cgpa, /between 0 and 10/)
  assert.match(validateProfile({ ...good, cgpa: '8.555' }).cgpa, /2 decimal places/)
  assert.match(validateProfile({ ...good, cgpa: '-1' }).cgpa, /must be a number/)
  assert.match(validateProfile({ ...good, cgpa: 'high' }).cgpa, /must be a number/)
  assert.equal(validateProfile({ ...good, tenthPercent: '100' }).tenthPercent, undefined)
  assert.match(validateProfile({ ...good, twelfthPercent: '100.5' }).twelfthPercent, /between 0 and 100/)
})

test('the USN is 6 to 20 letters and digits', () => {
  assert.ok(validateProfile({ ...good, usn: 'ab12' }).usn)
  assert.ok(validateProfile({ ...good, usn: '1RV 23 IS 001' }).usn)
  assert.equal(validateProfile({ ...good, usn: '1RV23IS001' }).usn, undefined)
})

test('the payload has real numbers and trimmed text', () => {
  assert.deepEqual(toPayload({ ...good, fullName: '  Asha Rao ' }), {
    fullName: 'Asha Rao',
    usn: '1rv23is001',
    branch: 'ISE',
    phone: '9876543210',
    cgpa: 8.75,
    tenthPercent: 92.4,
    twelfthPercent: 88,
  })
})

test('a saved profile becomes form text, and no profile becomes an empty form', () => {
  assert.deepEqual(toFormValues(null), EMPTY_PROFILE)
  assert.equal(toFormValues({ ...toPayload(good), cgpa: 9 }).cgpa, '9')
})

test('the shared fields are the 8 the office receives, with the email from the account', () => {
  const rows = sharedFields(toPayload(good), 'asha@example.com')
  assert.deepEqual(rows.map(([label]) => label), ['Full name', 'USN', 'Branch', 'Phone', 'Email', 'CGPA', '10th %', '12th %'])
  assert.deepEqual(rows[4], ['Email', 'asha@example.com'])
})

test('an old free-text branch asks for a new choice', () => {
  assert.equal(toFormValues({ ...good, branch: 'Info Sci' }).branch, '')
  assert.ok(validateProfile({ ...good, branch: 'Info Sci' }).branch)
  assert.ok(validateProfile({ ...good, branch: 'ise' }).branch)
  assert.equal(validateProfile({ ...good, branch: 'AIML' }).branch, undefined)
})
