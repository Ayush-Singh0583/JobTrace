import { request } from './client'

// Each returns { token, user }.
export function register({ name, email, password }) {
  return request('/auth/register', { method: 'POST', body: { name, email, password } })
}

export function login({ email, password }) {
  return request('/auth/login', { method: 'POST', body: { email, password } })
}

// Who owns the saved token? Returns { user }. Fails with 401 if the token is old or wrong.
export function getMe() {
  return request('/auth/me')
}
