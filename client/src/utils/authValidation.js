// The same rules as the server (models/accountFields.js, models/User.js and utils/password.js), so
// mistakes show up before anything is sent. The server checks again, so these are only a convenience.
// Each function returns an object like { email: "Email is not valid" }. Empty = no problems.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/

function newPasswordError(password) {
  if (!password) return 'Password is required'
  if (password.length < 8) return 'Password must be at least 8 characters'
  if (password.length > 72) return 'Password must be at most 72 characters'
  return ''
}

function emailError(email) {
  if (!email.trim()) return 'Email is required'
  return EMAIL_PATTERN.test(email.trim()) ? '' : 'Email is not valid'
}

// The first field of the login and the reset: the username, or the email if the person switched to it.
function accountErrors({ username, email }) {
  if (email !== undefined) {
    return emailError(email) ? { email: emailError(email) } : {}
  }
  if (!username.trim()) return { username: 'Username is required' }
  if (username.includes('@')) return { username: 'This looks like an email. Use the email button below.' }
  return {}
}

export function validateLogin({ username, email, password }) {
  const errors = accountErrors({ username, email })
  if (!password) errors.password = 'Password is required'
  return errors
}

export function validateRegister({ username, name, email, password }) {
  const errors = {}
  if (!username.trim()) errors.username = 'Username is required'
  else if (!USERNAME_PATTERN.test(username.trim())) {
    errors.username = 'Username must be 3 to 30 letters, digits or underscores'
  }

  const cleanName = name.trim()
  if (!cleanName) errors.name = 'Name is required'
  else if (cleanName.length < 2) errors.name = 'Name must be at least 2 characters'
  else if (cleanName.length > 60) errors.name = 'Name must be at most 60 characters'

  if (emailError(email)) errors.email = emailError(email)

  const passwordError = newPasswordError(password)
  if (passwordError) errors.password = passwordError
  return errors
}

export function validateChangePassword({ currentPassword, newPassword }) {
  const errors = {}
  if (!currentPassword) errors.currentPassword = 'Current password is required'
  const problem = newPasswordError(newPassword)
  if (problem) errors.newPassword = problem
  else if (newPassword === currentPassword) errors.newPassword = 'Choose a different password'
  return errors
}

export function validateChangeEmail({ email = '', password }) {
  return validateLogin({ email, password })
}

export function validatePassword({ password }) {
  return password ? {} : { password: 'Password is required' }
}

export function cleanResetCode(code) {
  return code.toUpperCase().replace(/[\s-]/g, '')
}

export function validateReset({ username, email, code, newPassword }) {
  const errors = accountErrors({ username, email })
  // The app shows 6 digits. Backup codes use the same alphabet as the setup key.
  if (!/^(\d{6}|[A-Z2-7]{10})$/.test(cleanResetCode(code))) {
    errors.code = 'Enter the 6 digits from your app or a 10-character backup code'
  }
  const passwordError = newPasswordError(newPassword)
  if (passwordError) errors.newPassword = passwordError
  return errors
}
