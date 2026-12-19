import { createContext, useContext, useEffect, useState } from 'react'
import * as adminApi from '../api/admin'
import { clearAdminToken, getAdminToken, saveAdminToken } from '../utils/token'

// "Which admin is logged in?" for the admin panel. Same idea as AuthContext, but it keeps its own
// token (utils/token.js) and talks only to /admin routes, so it never mixes with a user login.
const AdminAuthContext = createContext(null)

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null)
  const [checking, setChecking] = useState(Boolean(getAdminToken()))

  useEffect(() => {
    if (!getAdminToken()) return

    let ignore = false
    adminApi
      .getAdminMe()
      .then((data) => {
        if (!ignore) setAdmin(data.admin)
      })
      .catch(() => {
        if (!ignore) setAdmin(null) // old or wrong token: client.js has already cleared it on a 401
      })
      .finally(() => {
        if (!ignore) setChecking(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  async function login(values) {
    const data = await adminApi.adminLogin(values)
    saveAdminToken(data.token)
    setAdmin(data.admin)
  }

  function logout() {
    clearAdminToken()
    setAdmin(null)
  }

  return <AdminAuthContext.Provider value={{ admin, checking, login, logout }}>{children}</AdminAuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminAuth() {
  return useContext(AdminAuthContext)
}
