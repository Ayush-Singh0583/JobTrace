import { useState } from 'react'
import { updateSet } from '../../api/admin'
import ErrorMessage from '../ErrorMessage'
import FormField from '../FormField'

function SetDetailsForm({ set, onSaved }) {
  const [details, setDetails] = useState({
    name: set.name,
    description: set.description ?? '',
    autoAssignNewUsers: set.autoAssignNewUsers,
  })
  const [detailsError, setDetailsError] = useState('')
  const [detailsFieldErrors, setDetailsFieldErrors] = useState({})
  const [savingDetails, setSavingDetails] = useState(false)

  async function handleSaveDetails(event) {
    event.preventDefault()
    setDetailsError('')
    setDetailsFieldErrors({})
    setSavingDetails(true)
    try {
      const saved = await updateSet(set._id, details)
      onSaved({ name: saved.name, description: saved.description, autoAssignNewUsers: saved.autoAssignNewUsers })
    } catch (err) {
      if (err.details && typeof err.details === 'object') setDetailsFieldErrors(err.details)
      else setDetailsError(err.message)
    } finally {
      setSavingDetails(false)
    }
  }

  function fieldProps(name) {
    return {
      name,
      id: `set-${name}`,
      value: details[name],
      onChange: (event) => {
        setDetails({ ...details, [name]: event.target.value })
        setDetailsFieldErrors({ ...detailsFieldErrors, [name]: '' })
      },
      error: detailsFieldErrors[name],
    }
  }

  return (
    <section className="dashboard-section">
      <h2>Details</h2>
      <form className="form" onSubmit={handleSaveDetails} noValidate>
        {detailsError && <ErrorMessage message={detailsError} />}
        <FormField label="Name" {...fieldProps('name')} />
        <FormField label="Description" as="textarea" rows="2" {...fieldProps('description')} />
        <div className="field">
          <label className="checkbox-label">
            <input type="checkbox" checked={details.autoAssignNewUsers} onChange={(e) => setDetails({ ...details, autoAssignNewUsers: e.target.checked })} />
            Give this set to new accounts automatically (once it is published)
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={savingDetails}>
            {savingDetails ? 'Saving…' : 'Save details'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default SetDetailsForm
