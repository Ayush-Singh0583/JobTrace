import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorMessage from './ErrorMessage'

// The form shared by the Login and Register pages.
//   fields     [{ name, label, type, autoComplete, hint }]
//   validate   (values) => { field: message }, run before anything is sent
//   onSubmit   async (values) => ... ; if it throws an ApiError, its message and field details are shown
//   submitText the button text, e.g. "Log in"
//   footer     optional. { text, linkText, to }, e.g. "No account yet?" + "Create one" (the admin login has none)
function AuthForm({ title, fields, validate, onSubmit, submitText, busyText, footer }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, ''])))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  // A ref changes instantly (state does not), so two fast clicks cannot send two requests.
  const submittingRef = useRef(false)

  function handleChange(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    if (errors[name]) setErrors({ ...errors, [name]: '' }) // typing clears that field's error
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
        setErrors(err.details) // for example { email: "An account with this email already exists" }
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
      <form className="form" onSubmit={handleSubmit} noValidate>
        {submitError && <ErrorMessage message={submitError} />}

        {fields.map((field) => (
          <div className="field" key={field.name}>
            <label htmlFor={field.name}>{field.label}</label>
            <input
              id={field.name}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              value={values[field.name]}
              onChange={handleChange}
              aria-invalid={errors[field.name] ? 'true' : undefined}
              aria-describedby={errors[field.name] ? `${field.name}-error` : undefined}
            />
            {field.hint && !errors[field.name] && <p className="field-hint">{field.hint}</p>}
            {errors[field.name] && (
              <p className="field-error" id={`${field.name}-error`}>
                {errors[field.name]}
              </p>
            )}
          </div>
        ))}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? busyText : submitText}
          </button>
        </div>
      </form>
      {footer && (
        <p className="auth-switch">
          {footer.text} <Link to={footer.to}>{footer.linkText}</Link>
        </p>
      )}
    </div>
  )
}

export default AuthForm
