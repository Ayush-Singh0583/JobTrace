import { useEffect, useRef, useState } from 'react'
import { getProfile, saveProfile } from '../api/profile'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import { toFormValues, toPayload, validateProfile } from '../utils/profileValidation'

// The student's profile: the details the placement office receives when you apply to a campus drive.
function ProfilePage() {
  const [values, setValues] = useState(null) // form text, null until the profile is loaded
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [submitError, setSubmitError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const submittingRef = useRef(false) // changes instantly, so two fast clicks cannot save twice

  useEffect(() => {
    let ignore = false
    getProfile()
      .then((data) => {
        if (ignore) return
        setValues(toFormValues(data.profile))
        setEmail(data.email)
        setLoadError('')
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [reloadCount])

  function retry() {
    setLoading(true)
    setLoadError('')
    setReloadCount((n) => n + 1)
  }

  function handleChange(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    if (errors[name]) setErrors({ ...errors, [name]: '' })
    setSaved(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current) return
    const found = validateProfile(values)
    if (Object.keys(found).length > 0) {
      setErrors(found)
      setSaved(false)
      return
    }
    submittingRef.current = true
    setBusy(true)
    setSubmitError('')
    try {
      const data = await saveProfile(toPayload(values))
      setValues(toFormValues(data.profile)) // shows the saved form, e.g. the USN in capitals
      setErrors({})
      setSaved(true)
    } catch (err) {
      if (err.details && typeof err.details === 'object') setErrors(err.details)
      else setSubmitError(err.message)
    } finally {
      submittingRef.current = false
      setBusy(false)
    }
  }

  function field(name, label, hint, props = {}) {
    return (
      <div className="field">
        <label htmlFor={`profile-${name}`}>{label}</label>
        <input
          id={`profile-${name}`}
          name={name}
          type="text"
          value={values[name]}
          onChange={handleChange}
          aria-invalid={errors[name] ? 'true' : undefined}
          {...props}
        />
        {errors[name] ? <p className="field-error">{errors[name]}</p> : hint && <p className="field-hint">{hint}</p>}
      </div>
    )
  }

  let content
  if (loading) {
    content = <Loading message="Loading your profile…" />
  } else if (loadError) {
    content = <ErrorMessage message={loadError} onRetry={retry} />
  } else {
    content = (
      <form className="form" onSubmit={handleSubmit} noValidate>
        {submitError && <ErrorMessage message={submitError} />}
        {saved && (
          <p className="notice" role="status">
            Profile saved.
          </p>
        )}
        <div className="form-grid">
          {field('fullName', 'Full name')}
          {field('usn', 'USN', 'Your university seat number, like 1RV23IS001.', { autoCapitalize: 'characters' })}
          {field('branch', 'Branch', 'The short name your college uses, like ISE or CSE.')}
          {field('phone', 'Phone', '10-digit Indian mobile number.', { inputMode: 'numeric' })}
          <div className="field">
            <label htmlFor="profile-email">Email</label>
            <input id="profile-email" type="text" value={email} readOnly />
            <p className="field-hint">From your account. It cannot be changed here.</p>
          </div>
          {field('cgpa', 'CGPA', '0 to 10, up to 2 decimals.', { inputMode: 'decimal' })}
          {field('tenthPercent', '10th %', '0 to 100, up to 2 decimals.', { inputMode: 'decimal' })}
          {field('twelfthPercent', '12th %', '0 to 100, up to 2 decimals.', { inputMode: 'decimal' })}
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>
    )
  }

  return (
    <section>
      <div className="page-header">
        <h1>Your profile</h1>
      </div>
      <p className="card-note">
        Private to you. The placement office gets a copy of these details only when you apply to a specific campus drive,
        and you are shown exactly what is shared before it is sent.
      </p>
      {content}
    </section>
  )
}

export default ProfilePage
