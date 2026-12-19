import { Navigate } from 'react-router-dom'
import AuthForm from '../components/AuthForm'
import { useAuth } from '../context/AuthContext'
import { validateLogin } from '../utils/authValidation'

const FIELDS = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
]

function LoginPage() {
  const { user, login } = useAuth()

  // Already logged in: nothing to do here. (This also moves you on right after a successful login.)
  if (user) return <Navigate to="/" replace />

  return (
    <AuthForm
      title="Log in"
      fields={FIELDS}
      validate={validateLogin}
      onSubmit={login}
      submitText="Log in"
      busyText="Logging in…"
      footer={{ text: 'No account yet?', linkText: 'Create one', to: '/register' }}
    />
  )
}

export default LoginPage
