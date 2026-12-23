import test from 'node:test'
import assert from 'node:assert/strict'
import { validateChangePassword, validateChangeEmail, validateLogin, validateRegister, validateReset } from './authValidation.js'

const good = { username: 'Asha_Rao', name: 'Asha Rao', email: 'asha@example.com', password: 'password123' }

test('a good registration has no errors', () => {
  assert.deepEqual(validateRegister(good), {})
})

test('register: bad username, short name, bad email and short password each get a message', () => {
  const errors = validateRegister({ username: 'a b', name: 'A', email: 'nope', password: 'short' })
  assert.equal(errors.username, 'Username must be 3 to 30 letters, digits or underscores')
  assert.equal(errors.name, 'Name must be at least 2 characters')
  assert.equal(errors.email, 'Email is not valid')
  assert.equal(errors.password, 'Password must be at least 8 characters')
})

test('register: empty fields are reported as required', () => {
  const errors = validateRegister({ username: ' ', name: ' ', email: '', password: '' })
  assert.equal(errors.username, 'Username is required')
  assert.equal(errors.name, 'Name is required')
  assert.equal(errors.email, 'Email is required')
  assert.equal(errors.password, 'Password is required')
})

test('login needs a username (an email gets a hint) and some password (a short one may be an old password)', () => {
  assert.deepEqual(validateLogin({ username: 'asha', password: 'x' }), {})
  assert.match(validateLogin({ username: 'asha@example.com', password: 'x' }).username, /looks like an email/)
  assert.equal(validateLogin({ username: '', password: 'x' }).username, 'Username is required')
  assert.equal(validateLogin({ username: 'asha', password: '' }).password, 'Password is required')
})

test('when the person switched to the email, the email is checked instead of the username', () => {
  assert.deepEqual(validateLogin({ email: ' asha@example.com ', password: 'x' }), {})
  assert.deepEqual(validateLogin({ email: '', password: 'x' }), { email: 'Email is required' })
  assert.deepEqual(validateLogin({ email: 'asha', password: 'x' }), { email: 'Email is not valid' })
  assert.deepEqual(validateReset({ email: 'asha@example.com', code: '012345', newPassword: 'password123' }), {})
  assert.deepEqual(validateReset({ email: 'asha', code: '012345', newPassword: 'password123' }), {
    email: 'Email is not valid',
  })
})

test('reset needs a username, 6 digits and a good new password', () => {
  assert.deepEqual(validateReset({ username: 'asha', code: ' 012345 ', newPassword: 'password123' }), {})
  assert.deepEqual(Object.keys(validateReset({ username: '', code: '12345', newPassword: 'short' })).sort(), [
    'code',
    'newPassword',
    'username',
  ])
})

test('reset accepts one backup code, ignoring case, spaces and dashes', () => {
  const reset = (code) => validateReset({ username: 'asha', newPassword: good.password, code })
  for (const code of ['K7QFA-2MXPD', 'k7qfa2mxpd', ' k7qfa 2mXpd ', 'ABC-D2-34567', ' 012 345 ']) {
    assert.deepEqual(reset(code), {}, code)
  }
  for (const code of ['', '12345', 'K7QFA-2MXP', 'K7QFA-2MXPD3', 'K7QF0-1MXPD', 'K7QFA!2MXPD']) {
    assert.ok(reset(code).code, code)
  }
})

test('changing a password requires the old password and a different one of 8 to 72 characters', () => {
  const change = (newPassword) => validateChangePassword({ currentPassword: good.password, newPassword })
  assert.ok(validateChangePassword({ currentPassword: '', newPassword: good.password }).currentPassword)
  assert.match(change(good.password).newPassword, /different/)
  assert.ok(change('1234567').newPassword)
  assert.ok(change('x'.repeat(73)).newPassword)
  assert.deepEqual(change('x'.repeat(72)), {})
  assert.deepEqual(change('12345678'), {})
})

test('changing email needs a valid email and the current password', () => {
  assert.deepEqual(validateChangeEmail({ email: '  asha@example.com ', password: 'old' }), {})
  assert.deepEqual(validateChangeEmail({ email: 'bad', password: '' }), {
    email: 'Email is not valid',
    password: 'Password is required',
  })
})
