import { Link, Navigate } from 'react-router-dom'
import AuthForm from '../../components/AuthForm'
import ThemeToggle from '../../components/ThemeToggle'
import { useAdminAuth } from '../../context/AdminAuthContext'
import { validateLogin } from '../../utils/authValidation'

const FIELDS = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
]

// The admin login. There is no "create account" link: admins are made from the server's terminal.
function AdminLoginPage() {
  const { admin, login } = useAdminAuth()

  if (admin) return <Navigate to="/admin" replace />

  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <Link to="/admin" className="brand">
            JobTrace Admin
          </Link>
          <div className="header-user" />
          <ThemeToggle />
        </div>
      </header>
      <main className="container">
        <AuthForm
          title="Admin log in"
          fields={FIELDS}
          validate={validateLogin}
          onSubmit={login}
          submitText="Log in"
          busyText="Logging in…"
        />
      </main>
    </>
  )
}

export default AdminLoginPage
