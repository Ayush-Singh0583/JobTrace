import { useEffect, useRef, useState } from 'react'
import { getProfile, saveProfile } from '../api/profile'
import { ChangePasswordCard, ChangeEmailCard, DeleteAccountCard } from '../components/AccountCards'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { BRANCHES, BRANCH_NAMES } from '../constants'
import Loading from '../components/Loading'
import ResetCodesCard from '../components/ResetCodesCard'
import { useAuth } from '../context/AuthContext'
import { toFormValues, toPayload, validateProfile } from '../utils/profileValidation'

// The student's profile: the details the placement office receives when you apply to a campus drive.
function ProfilePage() {
  const { user, changePassword, markCodesOn } = useAuth()
  const [values, setValues] = useState(null) // form text, null until the profile is loaded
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
        const profile = toFormValues(data.profile)
        setValues(profile)
        if (data.profile?.branch && !profile.branch) {
          setErrors({ branch: 'Your saved branch is no longer listed. Choose your branch again.' })
        }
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

  function fieldProps(name) {
    return {
      id: `profile-${name}`,
      name,
      value: values[name],
      onChange: handleChange,
      error: errors[name],
    }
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
          <FormField label="Full name" {...fieldProps('fullName')} autoComplete="name" />
          <FormField label="USN" {...fieldProps('usn')} autoCapitalize="characters" hint="Your university seat number, like 1RV23IS001." />
          <FormField as="select" label="Branch" {...fieldProps('branch')}>
            <option value="">Choose your branch</option>
            {BRANCHES.map((code) => (
              <option key={code} value={code}>{code} – {BRANCH_NAMES[code]}</option>
            ))}
          </FormField>
          <FormField label="Phone" {...fieldProps('phone')} autoComplete="tel-national" inputMode="numeric" hint="10-digit Indian mobile number." />
          <FormField label="Email" id="profile-email" type="email" autoComplete="email" value={user.email} readOnly hint="Use Change email below to update this address." />
          <FormField label="CGPA" {...fieldProps('cgpa')} inputMode="decimal" hint="0 to 10, up to 2 decimals." />
          <FormField label="10th %" {...fieldProps('tenthPercent')} inputMode="decimal" hint="0 to 100, up to 2 decimals." />
          <FormField label="12th %" {...fieldProps('twelfthPercent')} inputMode="decimal" hint="0 to 100, up to 2 decimals." />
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
      <div className="account-cards">
        <ChangePasswordCard onSave={changePassword} />
        <ChangeEmailCard />
        <ResetCodesCard base="/auth" enabled={user.otpEnabled} backupCodesLeft={user.backupCodesLeft} onTurnedOn={markCodesOn} />
        <DeleteAccountCard />
      </div>
    </section>
  )
}

export default ProfilePage
