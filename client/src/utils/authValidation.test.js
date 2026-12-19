import test from 'node:test'
import assert from 'node:assert/strict'
import { validateLogin, validateRegister } from './authValidation.js'

const good = { name: 'Asha Rao', email: 'asha@example.com', password: 'password123' }

test('a good registration has no errors', () => {
  assert.deepEqual(validateRegister(good), {})
})

test('register: short name, bad email and short password each get a message', () => {
  const errors = validateRegister({ name: 'A', email: 'nope', password: 'short' })
  assert.equal(errors.name, 'Name must be at least 2 characters')
  assert.equal(errors.email, 'Email is not valid')
  assert.equal(errors.password, 'Password must be at least 8 characters')
})

test('register: empty fields are reported as required', () => {
  const errors = validateRegister({ name: ' ', email: '', password: '' })
  assert.equal(errors.name, 'Name is required')
  assert.equal(errors.email, 'Email is required')
  assert.equal(errors.password, 'Password is required')
})

test('login only needs an email that looks right and some password (a short one may be an old password)', () => {
  assert.deepEqual(validateLogin({ email: 'asha@example.com', password: 'x' }), {})
  assert.equal(validateLogin({ email: 'asha', password: 'x' }).email, 'Email is not valid')
  assert.equal(validateLogin({ email: 'asha@example.com', password: '' }).password, 'Password is required')
})
