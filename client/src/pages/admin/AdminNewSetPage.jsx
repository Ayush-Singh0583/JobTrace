import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createSet } from '../../api/admin'
import ErrorMessage from '../../components/ErrorMessage'
import { formatLevel, formatTopic } from '../../utils/format'
import { checkSetItems, sheetToSetItems } from '../../utils/setImport'

const PREVIEW_ROWS = 8 // how many rows the preview table shows

// Make a problem set from a CSV file: choose the file, look at the preview, then create the set.
// The file is read here in the browser (same reader as the user's import). The server only gets the
// name, the description and the items, and the new set starts as a draft: nothing reaches users yet.
function AdminNewSetPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState({ name: '', description: '', autoAssignNewUsers: false })
  const [fieldErrors, setFieldErrors] = useState({})
  const [parsed, setParsed] = useState(null) // { fileName, good, bad } after a good file
  const [fileError, setFileError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [busy, setBusy] = useState(false)
  // A ref changes instantly (state does not), so two fast clicks cannot create two sets.
  const submittingRef = useRef(false)

  function handleChange(event) {
    const { name, value, type, checked } = event.target
    setValues({ ...values, [name]: type === 'checkbox' ? checked : value })
    if (fieldErrors[name]) setFieldErrors({ ...fieldErrors, [name]: '' })
  }

  async function handleFile(event) {
    const file = event.target.files[0]
    setParsed(null)
    setFileError('')
    setSubmitError('')
    if (!file) return

    let text
    try {
      text = await file.text()
    } catch {
      setFileError('The file could not be read.')
      return
    }
    const { items, error } = sheetToSetItems(text)
    if (error) {
      setFileError(error)
      return
    }
    const { good, bad } = checkSetItems(items)
    setParsed({ fileName: file.name, good, bad })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current) return

    const errors = {}
    const name = values.name.trim()
    if (!name) errors.name = 'Name is required'
    else if (name.length < 2) errors.name = 'Name must be at least 2 characters'
    else if (name.length > 80) errors.name = 'Name must be at most 80 characters'
    if (values.description.length > 500) errors.description = 'Description must be at most 500 characters'
    if (!parsed) errors.file = 'Choose a CSV file'
    else if (parsed.good.length === 0) errors.file = 'The file has no usable questions'
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    submittingRef.current = true
    setBusy(true)
    setSubmitError('')
    try {
      const answer = await createSet({
        name,
        description: values.description.trim(),
        autoAssignNewUsers: values.autoAssignNewUsers,
        items: parsed.good,
      })
      // Go to the new set. The page shows a note, and any rows the server left out.
      navigate(`/admin/sets/${answer.set._id}`, { state: { created: { count: answer.set.items.length, errors: answer.errors } } })
    } catch (err) {
      if (err.details && typeof err.details === 'object') {
        setFieldErrors(err.details)
      } else {
        setSubmitError(err.message)
      }
      submittingRef.current = false
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>New set from CSV</h1>
      </div>

      <form className="form" onSubmit={handleSubmit} noValidate>
        {submitError && <ErrorMessage message={submitError} />}

        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" type="text" value={values.name} onChange={handleChange} aria-invalid={fieldErrors.name ? 'true' : undefined} />
          {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
        </div>

        <div className="field">
          <label htmlFor="description">Description</label>
          <textarea id="description" name="description" rows="2" value={values.description} onChange={handleChange} />
          {fieldErrors.description ? (
            <p className="field-error">{fieldErrors.description}</p>
          ) : (
            <p className="field-hint">Optional. Up to 500 characters.</p>
          )}
        </div>

        <div className="field">
          <label htmlFor="set-file">CSV file</label>
          <input id="set-file" type="file" accept=".csv,text/csv" onChange={handleFile} disabled={busy} />
          <p className="field-hint">
            The same sheet columns as the user import: Done, #, Topic, Question, Difficulty, Link, Companies, Remarks.
            The Done column is ignored: every user keeps their own progress.
          </p>
          {fileError && <ErrorMessage message={fileError} />}
          {fieldErrors.file && <p className="field-error">{fieldErrors.file}</p>}
        </div>

        <div className="field">
          <label className="checkbox-label">
            <input type="checkbox" name="autoAssignNewUsers" checked={values.autoAssignNewUsers} onChange={handleChange} />
            Give this set to new accounts automatically (once it is published)
          </label>
        </div>

        {parsed && (
          <div role="status" className="import-result">
            <p>
              <strong>{parsed.good.length}</strong> questions found in {parsed.fileName}
              {parsed.bad.length > 0 && <>, {parsed.bad.length} cannot be used</>}.
            </p>
            {parsed.bad.length > 0 && (
              <ul className="import-errors">
                {parsed.bad.map((row) => (
                  <li key={row.row}>
                    Row {row.row}
                    {row.title ? ` (${row.title})` : ''}: {row.message}
                  </li>
                ))}
              </ul>
            )}
            {parsed.good.length > 0 && (
              <div className="card table-wrap">
                <table className="problem-table">
                  <caption className="visually-hidden">Preview of the first questions</caption>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Topic</th>
                      <th scope="col">Question</th>
                      <th scope="col">Difficulty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.good.slice(0, PREVIEW_ROWS).map((item) => (
                      <tr key={item.title}>
                        <td className="col-number">{item.number}</td>
                        <td>{formatTopic(item.topic)}</td>
                        <td className="col-question">{item.title}</td>
                        <td>
                          <span className={`pill pill-${item.level}`}>{formatLevel(item.level)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {parsed.good.length > PREVIEW_ROWS && (
              <p className="field-hint">…and {parsed.good.length - PREVIEW_ROWS} more.</p>
            )}
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating…' : 'Create set (draft)'}
          </button>
          <Link to="/admin/sets" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}

export default AdminNewSetPage
