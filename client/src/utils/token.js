// The login token lives in localStorage, so a page refresh keeps you logged in.
// (Downside: any script running on the page can read it. See "Known limitations" in the README.)
const KEY = 'jobtrace-token'

export function getToken() {
  return localStorage.getItem(KEY)
}

export function saveToken(token) {
  localStorage.setItem(KEY, token)
}

export function clearToken() {
  localStorage.removeItem(KEY)
}

// The admin panel has its own token under its own key. A user who is logged in has no admin token,
// and an admin who is logged in has no user token, so the two logins never mix.
const ADMIN_KEY = 'jobtrace-admin-token'

export function getAdminToken() {
  return localStorage.getItem(ADMIN_KEY)
}

export function saveAdminToken(token) {
  localStorage.setItem(ADMIN_KEY, token)
}

export function clearAdminToken() {
  localStorage.removeItem(ADMIN_KEY)
}
