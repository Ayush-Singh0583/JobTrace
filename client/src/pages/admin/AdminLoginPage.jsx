import { Navigate } from 'react-router-dom'
import AccountForm from '../../components/AccountForm'
import { useAdminAuth } from '../../context/AdminAuthContext'
import { validateLogin } from '../../utils/authValidation'

const FIELDS = [{ name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' }]

// The admin login. There is no "create account" link: admins are made from the server's terminal.
function AdminLoginPage() {
  const { admin, login } = useAdminAuth()

  if (admin) return <Navigate to="/admin" replace />

  return (
    <AccountForm
      title="Admin log in"
      fields={FIELDS}
      switchText="Log in with"
      validate={validateLogin}
      onSubmit={login}
      submitText="Log in"
      busyText="Logging in…"
      forgotLink="/admin/reset-password"
    />
  )
}

export default AdminLoginPage
