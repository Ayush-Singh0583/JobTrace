import { useState } from 'react'
import AuthForm from './AuthForm'

const USERNAME = { name: 'username', label: 'Username', type: 'text', autoComplete: 'username' }
const EMAIL = { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' }

// A form that starts with "which account is yours?": the login and the password reset, for users and admins.
// It asks for the username. The button under the form switches to the email for people who prefer that.
//   fields      the fields that come after the username or email
//   switchText  the start of that button's text, e.g. "Log in with" -> "Log in with email instead"
//   the rest    goes straight to AuthForm
function AccountForm({ fields, switchText, ...rest }) {
  const [byEmail, setByEmail] = useState(false)

  return (
    <AuthForm
      {...rest}
      fields={[byEmail ? EMAIL : USERNAME, ...fields]}
      switchButton={{
        text: `${switchText} ${byEmail ? 'username' : 'email'} instead`,
        onClick: () => setByEmail(!byEmail),
      }}
    />
  )
}

export default AccountForm
