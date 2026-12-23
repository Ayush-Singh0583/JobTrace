import { Navigate } from 'react-router-dom'
import AccountForm from '../components/AccountForm'
import { useAuth } from '../context/AuthContext'
import { validateLogin } from '../utils/authValidation'

const FIELDS = [{ name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' }]

function LoginPage() {
  const { user, login } = useAuth()

  // Already logged in: nothing to do here. (This also moves you on right after a successful login.)
  if (user) return <Navigate to="/" replace />

  return (
    <AccountForm
      title="Log in"
      fields={FIELDS}
      switchText="Log in with"
      validate={validateLogin}
      onSubmit={login}
      submitText="Log in"
      busyText="Logging in…"
      forgotLink="/reset-password"
      footer={{ text: 'No account yet?', linkText: 'Create one', to: '/register' }}
    />
  )
}

export default LoginPage
