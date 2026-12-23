import { useEffect, useState } from 'react'

// Keep the list on screen until the student or admin has saved a copy.
function BackupCodes({ codes, onSaved }) {
  const [copying, setCopying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  async function copyAll() {
    setCopying(true)
    setError('')
    try {
      await navigator.clipboard.writeText(codes.join('\n'))
      setCopied(true)
    } catch {
      setError('Could not copy the codes. Select them and copy them by hand.')
    } finally {
      setCopying(false)
    }
  }

  return (
    <div>
      <h3>Save your backup codes</h3>
      <p role="status">
        If you lose your phone, use a backup code to reset your password. Each code works once.
        These codes are shown only now. Keep them somewhere safe.
      </p>
      <ul className="backup-codes">
        {codes.map((code) => <li key={code}><code>{code}</code></li>)}
      </ul>
      <div className="form-actions">
        <button type="button" className="btn btn-secondary copy-codes" onClick={copyAll} disabled={copying || copied} aria-live="polite">
          {copied ? 'Copied' : copying ? 'Copying…' : 'Copy all'}
        </button>
        <button type="button" className="btn btn-primary" onClick={onSaved}>
          I have saved them
        </button>
      </div>
      <p className="account-feedback" role="alert">{error}</p>
    </div>
  )
}

export default BackupCodes
