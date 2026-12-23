import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import FormField from './FormField'
import ErrorMessage from './ErrorMessage'

// The form behind the login, register and password reset pages.
//   fields     [{ name, label, type, autoComplete, hint }]
//   validate   (values) => { field: message }, run before anything is sent
//   onSubmit   async (values) => ... ; if it throws an ApiError, its message and field details are shown
//   submitText the button text, e.g. "Log in"
//   intro      optional. A sentence under the title
//   switchButton optional. { text, onClick }: a second button, "Log in with email instead" (see AccountForm)
//   forgotLink optional. Where "Forgot your password?" goes
//   footer     optional. { text, linkText, to }, e.g. "No account yet?" + "Create one" (the admin login has none)
function AuthForm({
  title,
  fields,
  validate,
  onSubmit,
  submitText,
  busyText,
  intro,
  switchButton,
  forgotLink,
  footer,
}) {
  const [typed, setTyped] = useState({}) // everything typed so far, by field name
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  // A ref changes instantly (state does not), so two fast clicks cannot send two requests.
  const submittingRef = useRef(false)

  // Only the fields on screen are checked and sent: the login can swap "username" for "email".
  const values = Object.fromEntries(fields.map((field) => [field.name, typed[field.name] ?? '']))

  function handleChange(event) {
    const { name, value } = event.target
    setTyped({ ...typed, [name]: value })
    if (errors[name]) setErrors({ ...errors, [name]: '' }) // typing clears that field's error
  }

  function handleSwitch() {
    setErrors({})
    setSubmitError('')
    switchButton.onClick()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current) return

    const found = validate(values)
    if (Object.keys(found).length > 0) {
      setErrors(found)
      setSubmitError('')
      return
    }

    submittingRef.current = true
    setBusy(true)
    setSubmitError('')
    try {
      await onSubmit(values) // on success the page moves on, so there is nothing more to do here
    } catch (err) {
      if (err.details && typeof err.details === 'object') {
        setErrors(err.details) // for example { username: "This username is already taken" }
        setSubmitError('')
      } else {
        setSubmitError(err.message)
      }
      submittingRef.current = false
      setBusy(false)
    }
  }

  return (
    <div className="auth-card">
      <h1>{title}</h1>
      {intro && <p className="card-note">{intro}</p>}
      <form className="form" onSubmit={handleSubmit} noValidate>
        {submitError && <ErrorMessage message={submitError} />}

        {fields.map((field) => (
          <FormField
            key={field.name}
            {...field}
            value={values[field.name]}
            onChange={handleChange}
            error={errors[field.name]}
          />
        ))}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? busyText : submitText}
          </button>
          {switchButton && (
            <button type="button" className="btn btn-secondary" onClick={handleSwitch} disabled={busy}>
              {switchButton.text}
            </button>
          )}
        </div>
      </form>
      {forgotLink && (
        <p className="auth-switch">
          <Link to={forgotLink}>Forgot your password?</Link>
        </p>
      )}
      {footer && (
        <p className="auth-switch">
          {footer.text} <Link to={footer.to}>{footer.linkText}</Link>
        </p>
      )}
    </div>
  )
}

export default AuthForm
