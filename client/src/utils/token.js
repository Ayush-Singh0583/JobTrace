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
