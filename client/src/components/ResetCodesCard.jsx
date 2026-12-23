import { useRef, useState } from 'react'
import { confirmCodeSetup, renewBackupCodes, startCodeSetup } from '../api/auth'
import BackupCodes from './BackupCodes'
import FormField from './FormField'
import QrCode from './QrCode'

// Sets up password-reset codes in an authenticator app (Microsoft or Google Authenticator, Aegis, ...).
// 1. type your password  2. scan the QR code  3. type the first code, which proves it works.
//   base     '/auth' for a user, '/admin/auth' for an admin
//   enabled  true when the account already has codes
//   onTurnedOn  called when the first code was right, so the login state can remember it
function ResetCodesCard({ base, enabled, backupCodesLeft, onTurnedOn }) {
  const [action, setAction] = useState(enabled ? '' : 'setup')
  const [setup, setSetup] = useState(null) // { secret, link } between step 1 and step 3
  const [codes, setCodes] = useState(null)
  const [value, setValue] = useState('') // the password in step 1, the code in step 3
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false) // changes instantly, so a double click sends one request
  const renew = action === 'renew'

  let submitLabel = enabled ? 'Set up a new phone' : 'Set up reset codes'
  if (renew) submitLabel = 'Make new backup codes'
  if (setup) submitLabel = 'Turn on reset codes'

  function cancel() {
    setAction(enabled ? '' : 'setup')
    setSetup(null)
    setValue('')
    setError('')
    setFieldError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (busyRef.current) return
    if (!value || (setup && !/^\d{6}$/.test(value.trim()))) {
      setFieldError(setup ? 'Enter the 6 digits your app shows' : 'Password is required')
      return
    }
    busyRef.current = true
    setBusy(true)
    setError('')
    setFieldError('')
    try {
      if (setup || renew) {
        const result = renew ? await renewBackupCodes(base, value) : await confirmCodeSetup(base, value.trim())
        setSetup(null)
        setAction('')
        setCodes(result.backupCodes)
        onTurnedOn(result.backupCodes.length)
      } else {
        setSetup(await startCodeSetup(base, value))
      }
      setValue('')
    } catch (err) {
      const message = err.details?.password || err.details?.code
      if (message) setFieldError(message)
      else setError(err.message)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <section className="card account-card" aria-labelledby="reset-codes">
      <h2 id="reset-codes">Password reset codes</h2>
      <p className="card-note">
        {enabled
          ? 'Reset a forgotten password with your authenticator app or a backup code.'
          : 'Set up an authenticator app on your phone so you can reset a forgotten password.'}
      </p>
      {enabled && (
        <p className="codes-left" role="status">
          Reset codes are on. {backupCodesLeft} backup {backupCodesLeft === 1 ? 'code' : 'codes'} left.
        </p>
      )}
      {codes ? (
        <BackupCodes codes={codes} onSaved={() => setCodes(null)} />
      ) : !action ? (
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={() => setAction('renew')}>
            Make new backup codes
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setAction('setup')}>
            Set up a new phone
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {enabled && (
            <p className="card-note">
              {renew
                ? 'Making new backup codes immediately stops all old backup codes from working.'
                : 'Confirming the new phone replaces your previous app setup and all old backup codes.'}
            </p>
          )}
          {setup && (
            <>
              <div className="field">
                <p>
                  Scan this with your authenticator app. In Microsoft Authenticator choose + and then “Other account”. It
                  is shown only now.
                </p>
                <QrCode text={setup.link} label="QR code for your authenticator app" />
              </div>
              <div className="field">
                <p>
                  Cannot scan it? Type this key in the app (time based), or <a href={setup.link}>open it in the app</a> if
                  you are on your phone.
                </p>
                <code className="setup-key">{setup.secret.match(/.{4}/g).join(' ')}</code>
              </div>
            </>
          )}
          {/* key: a new input for step 3, so the browser does not treat the code as a password */}
          <FormField
            key={setup ? 'code' : 'password'}
            id="reset-codes-input"
            name={setup ? 'code' : 'password'}
            label={setup ? 'The 6-digit code the app shows' : 'Current password'}
            type={setup ? 'text' : 'password'}
            inputMode={setup ? 'numeric' : undefined}
            autoComplete={setup ? 'one-time-code' : 'current-password'}
            value={value}
            disabled={busy}
            error={fieldError}
            onChange={(event) => {
              setValue(event.target.value)
              setFieldError('')
              setError('')
            }}
          />
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Checking…' : submitLabel}
            </button>
            {(enabled || setup) && (
              <button type="button" className="btn btn-secondary" onClick={cancel} disabled={busy}>
                Cancel
              </button>
            )}
          </div>
          <p className="account-feedback" role="alert">{error}</p>
        </form>
      )}
    </section>
  )
}

export default ResetCodesCard
