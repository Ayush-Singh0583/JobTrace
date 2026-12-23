import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteAccount } from '../api/auth'
import { useAuth } from '../context/AuthContext'
import { validateChangeEmail, validateChangePassword, validatePassword } from '../utils/authValidation'
import ConfirmDialog from './ConfirmDialog'
import FormField from './FormField'

const PASSWORD = { name: 'password', label: 'Current password', type: 'password', autoComplete: 'current-password' }
const DELETE_MESSAGE = 'This permanently deletes your account, profile, drives (including stages and notes), practice problems and campus applications.'

// Each card has its own form so an error or a saved password never affects the next one.
function AccountCard({ id, title, description, fields, validate, onSave, success, danger = false }) {
  const [values, setValues] = useState({})
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  function handleChange(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    setErrors({ ...errors, [name]: '' })
    setError('')
    setSaved(false)
  }

  function handleSubmit(event) {
    event.preventDefault()
    const found = validate(values)
    setErrors(found)
    setError('')
    setSaved(false)
    if (Object.keys(found).length > 0) return
    if (danger) setConfirming(true)
    else save()
  }

  async function save() {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    try {
      await onSave(values)
      setValues({})
      setSaved(true)
    } catch (err) {
      if (err.details) setErrors(err.details)
      else setError(err.message)
    } finally {
      setConfirming(false)
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <section className="card account-card" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p className="card-note">{description}</p>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          {fields.map((field) => (
            <FormField
              key={field.name}
              {...field}
              id={`${id}-${field.name}`}
              value={values[field.name] ?? ''}
              onChange={handleChange}
              disabled={busy}
              error={errors[field.name]}
            />
          ))}
        </div>
        <div className="account-actions">
          <button type="submit" className={danger ? 'btn btn-danger' : 'btn btn-primary'} disabled={busy}>
            {busy ? 'Saving…' : title}
          </button>
          <p className="account-feedback" role={error ? 'alert' : 'status'}>
            {error || (saved && success)}
          </p>
        </div>
      </form>
      {danger && (
        <ConfirmDialog
          open={confirming}
          title="Delete your account for good?"
          message={`${description} You cannot undo this. Copies already downloaded by the placement office cannot be recalled.`}
          confirmLabel={title}
          danger
          busy={busy}
          onConfirm={save}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  )
}

export function ChangePasswordCard({ onSave }) {
  return (
    <AccountCard
      id="change-password"
      title="Change password"
      description="A new password logs you out on every other device."
      fields={[
        { ...PASSWORD, name: 'currentPassword' },
        { name: 'newPassword', label: 'New password', type: 'password', autoComplete: 'new-password', hint: '8 to 72 characters.' },
      ]}
      validate={validateChangePassword}
      onSave={onSave}
      success="Password changed. All other devices are logged out."
    />
  )
}

export function ChangeEmailCard() {
  const { changeEmail } = useAuth()
  return (
    <AccountCard
      id="change-email"
      title="Change email"
      description="You log in with it, and new applications use it. Applications you already sent keep the old one."
      fields={[{ name: 'email', label: 'New email', type: 'email', autoComplete: 'email' }, PASSWORD]}
      validate={validateChangeEmail}
      onSave={changeEmail}
      success="Email changed."
    />
  )
}

export function DeleteAccountCard() {
  const { logout } = useAuth()
  const navigate = useNavigate()

  async function remove(values) {
    await deleteAccount(values)
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <AccountCard
      id="delete-account"
      title="Delete account"
      description={DELETE_MESSAGE}
      fields={[PASSWORD]}
      validate={validatePassword}
      onSave={remove}
      danger
    />
  )
}
