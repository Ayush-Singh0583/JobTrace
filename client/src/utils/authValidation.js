// The same rules as the server (models/User.js and authController.js), so mistakes show up
// before anything is sent. The server checks again, so these are only a convenience.
// Each function returns an object like { email: "Email is not valid" }. Empty = no problems.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateLogin({ email, password }) {
  const errors = {}
  if (!email.trim()) errors.email = 'Email is required'
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Email is not valid'
  if (!password) errors.password = 'Password is required'
  return errors
}

export function validateRegister({ name, email, password }) {
  const errors = validateLogin({ email, password })
  const cleanName = name.trim()
  if (!cleanName) errors.name = 'Name is required'
  else if (cleanName.length < 2) errors.name = 'Name must be at least 2 characters'
  else if (cleanName.length > 60) errors.name = 'Name must be at most 60 characters'

  if (password && password.length < 8) errors.password = 'Password must be at least 8 characters'
  else if (password.length > 72) errors.password = 'Password must be at most 72 characters'
  return errors
}
