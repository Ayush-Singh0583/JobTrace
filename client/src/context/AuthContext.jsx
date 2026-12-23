import { createContext, useContext, useEffect, useState } from 'react'
import * as authApi from '../api/auth'
import { clearToken, getToken, saveToken } from '../utils/token'

// "Who is logged in?" for the whole app. Any component can ask with useAuth().
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // True while we check a saved token with the server. Pages wait for this, so a refresh does not
  // flash the login page for a moment.
  const [checking, setChecking] = useState(Boolean(getToken()))

  useEffect(() => {
    if (!getToken()) return

    let ignore = false
    authApi
      .getMe()
      .then((data) => {
        if (!ignore) setUser(data.user)
      })
      .catch(() => {
        // The token is old or wrong (client.js has already cleared it on a 401), or the server is
        // down. Either way we cannot show private pages, so we treat the person as logged out.
        if (!ignore) setUser(null)
      })
      .finally(() => {
        if (!ignore) setChecking(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  // Both save the token and the user. They throw an ApiError when the server says no,
  // so the form that called them can show the message.
  async function login(values) {
    const data = await authApi.login(values)
    saveToken(data.token)
    setUser(data.user)
  }

  async function register(values) {
    const data = await authApi.register(values)
    saveToken(data.token)
    setUser(data.user)
  }

  async function changePassword(values) {
    const token = getToken()
    const data = await authApi.changePassword('/auth', values)
    // The old token stopped working. Don't log someone back in if they logged out while waiting.
    if (getToken() === token) saveToken(data.token)
  }

  async function changeEmail(values) {
    const { user } = await authApi.changeEmail(values)
    setUser((current) => current && { ...current, email: user.email })
  }

  function logout() {
    clearToken()
    setUser(null)
  }

  // The profile page calls this when reset codes were just turned on, so it still says "On" when you come back.
  function markCodesOn(backupCodesLeft) {
    setUser((current) => current && { ...current, otpEnabled: true, backupCodesLeft })
  }

  return (
    <AuthContext.Provider value={{ user, checking, login, register, logout, changePassword, changeEmail, markCodesOn }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext)
}
