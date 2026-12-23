import { Navigate } from 'react-router-dom'
import AuthForm from '../components/AuthForm'
import { useAuth } from '../context/AuthContext'
import { validateRegister } from '../utils/authValidation'

const FIELDS = [
  {
    name: 'username',
    label: 'Username',
    type: 'text',
    autoComplete: 'username',
    hint: 'You log in with this. 3 to 30 letters, digits or underscores.',
  },
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    hint: 'At least 8 characters.',
  },
]

function RegisterPage() {
  const { user, register } = useAuth()

  if (user) return <Navigate to="/" replace />

  return (
    <AuthForm
      title="Create your account"
      fields={FIELDS}
      validate={validateRegister}
      onSubmit={register}
      submitText="Create account"
      busyText="Creating account…"
      footer={{ text: 'Already have an account?', linkText: 'Log in', to: '/login' }}
    />
  )
}

export default RegisterPage
