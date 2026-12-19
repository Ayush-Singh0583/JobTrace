import { Navigate } from 'react-router-dom'
import { useAdminAuth } from '../../context/AdminAuthContext'
import Loading from '../Loading'

// Wraps the private admin pages. Not logged in as an admin (a normal user login does not count):
// go to /admin/login. Still checking the saved admin token: wait.
function AdminRequire({ children }) {
  const { admin, checking } = useAdminAuth()

  if (checking) return <Loading message="Checking your login…" />
  if (!admin) return <Navigate to="/admin/login" replace />
  return children
}

export default AdminRequire
