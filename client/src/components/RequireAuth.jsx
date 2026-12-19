import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Loading from './Loading'

// Wraps the private pages. Not logged in: go to /login. Still checking the saved token: wait.
function RequireAuth({ children }) {
  const { user, checking } = useAuth()

  if (checking) return <Loading message="Checking your login…" />
  if (!user) return <Navigate to="/login" replace />
  return children
}

export default RequireAuth
