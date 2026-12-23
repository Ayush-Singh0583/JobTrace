import { useState } from 'react'
import { Link } from 'react-router-dom'
import { resetPassword } from '../api/auth'
import AccountForm from '../components/AccountForm'
import { validateReset } from '../utils/authValidation'

const FIELDS = [
  {
    name: 'code',
    label: 'Authenticator code or backup code',
    type: 'text',
    autoComplete: 'one-time-code',
    hint: 'Enter the 6 digits from your app or an unused backup code like K7QFA-2MXPD. Spaces, dashes and capitals do not matter.',
  },
  {
    name: 'newPassword',
    label: 'New password',
    type: 'password',
    autoComplete: 'new-password',
    hint: 'At least 8 characters.',
  },
]

// "Forgot your password?" for users (base "/auth") and admins (base "/admin/auth").
function ResetPasswordPage({ base, loginPath }) {
  const [done, setDone] = useState(false)

  if (done) {
    return (
      <div className="auth-card">
        <h1>Password changed</h1>
        <p>You are logged out everywhere. Log in with your new password.</p>
        <p className="auth-switch">
          <Link to={loginPath}>Log in</Link>
        </p>
      </div>
    )
  }

  return (
    <AccountForm
      title="Reset your password"
      intro="This works if you set up reset codes in an authenticator app before."
      fields={FIELDS}
      switchText="Use my"
      validate={validateReset}
      onSubmit={async (values) => {
        await resetPassword(base, values)
        setDone(true)
      }}
      submitText="Change password"
      busyText="Checking…"
      footer={{ text: 'Remember it again?', linkText: 'Log in', to: loginPath }}
    />
  )
}

export default ResetPasswordPage
