import { request } from './client'
import { cleanResetCode } from '../utils/authValidation'
import { solvePuzzle } from '../utils/humanCheck'

// For login, register and reset: first solves the "are you human" puzzle, then sends the request with
// the answer. A puzzle works once, so every try gets a new one.
export async function requestAsHuman(path, body) {
  const puzzle = await request('/human-check')
  const answer = await solvePuzzle(puzzle)
  return request(path, { method: 'POST', body, headers: { 'X-Human-Check': answer } })
}

// Each returns { token, user }.
export function register({ username, name, email, password }) {
  return requestAsHuman('/auth/register', { username, name, email, password })
}

// With a username, or with an email if the person chose that (the other one is undefined and not sent).
export function login({ username, email, password }) {
  return requestAsHuman('/auth/login', { username, email, password })
}

// Who owns the saved token? Returns { user }. Fails with 401 if the token is old or wrong.
export function getMe() {
  return request('/auth/me')
}

// Password reset codes. Users and admins have the same routes under a different address:
//   base = '/auth' for a user, '/admin/auth' for an admin
export function startCodeSetup(base, password) {
  return request(`${base}/otp/setup`, { method: 'POST', body: { password } }) // { secret, link }
}

export function confirmCodeSetup(base, code) {
  return request(`${base}/otp/confirm`, { method: 'POST', body: { code } })
}

export function resetPassword(base, { username, email, code, newPassword }) {
  return requestAsHuman(`${base}/reset-password`, { username, email, code: cleanResetCode(code), newPassword })
}

export function changePassword(base, { currentPassword, newPassword }) {
  return request(`${base}/change-password`, { method: 'POST', body: { currentPassword, newPassword } })
}

export function changeEmail({ email, password }) {
  return request('/auth/email', { method: 'PUT', body: { email: email.trim(), password } })
}

export function deleteAccount({ password }) {
  return request('/auth/delete-account', { method: 'POST', body: { password } })
}

export function renewBackupCodes(base, password) {
  return request(`${base}/otp/backup-codes`, { method: 'POST', body: { password } })
}
