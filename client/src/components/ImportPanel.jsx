import { useRef, useState } from 'react'
import { importProblems } from '../api/problems'
import { sheetToProblems } from '../utils/problemImport'
import ErrorMessage from './ErrorMessage'

// "Import CSV": pick a file, see how many problems it holds, then send them to the server.
// The file is read here in the browser. Nothing is uploaded as a file: the server only gets the rows.
//   onImported  called after an import that added something, so the list can load again
//   onClose     called by the Close button
function ImportPanel({ onImported, onClose }) {
  const [parsed, setParsed] = useState(null) // { fileName, problems } after a good file
  const [fileError, setFileError] = useState('') // the file cannot be used
  const [result, setResult] = useState(null) // { added, skipped, errors } from the server
  const [sentRows, setSentRows] = useState([]) // the rows we sent, to name the rows with errors
  const [submitError, setSubmitError] = useState('') // the request itself failed
  const [busy, setBusy] = useState(false)
  // A ref changes instantly (state does not), so two fast clicks cannot send the import twice.
  const isImportingRef = useRef(false)

  async function handleFile(event) {
    const file = event.target.files[0]
    setParsed(null)
    setResult(null)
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

    const { problems, error } = sheetToProblems(text)
    if (error) {
      setFileError(error)
    } else {
      setParsed({ fileName: file.name, problems })
    }
  }

  async function handleImport() {
    if (isImportingRef.current || !parsed) return
    isImportingRef.current = true
    setBusy(true)
    setSubmitError('')
    try {
      const answer = await importProblems(parsed.problems)
      setSentRows(parsed.problems)
      setResult(answer)
      setParsed(null) // the rows are sent: a second click must not send them again
      if (answer.added > 0) onImported()
    } catch (err) {
      setSubmitError(err.message)
    } finally {
      isImportingRef.current = false
      setBusy(false)
    }
  }

  const solvedCount = parsed ? parsed.problems.filter((p) => p.status === 'solved').length : 0

  return (
    <section className="card import-panel" aria-label="Import problems from a CSV file">
      <div className="field">
        <label htmlFor="csv-file">CSV file</label>
        <input id="csv-file" type="file" accept=".csv,text/csv" onChange={handleFile} disabled={busy} />
        <p className="field-hint">
          Columns: Done, #, Topic, Question, Difficulty, Link, Companies, Remarks. Titles that are already
          in your log are skipped.
        </p>
      </div>

      {fileError && <ErrorMessage message={fileError} />}
      {submitError && <ErrorMessage message={submitError} />}

      {parsed && (
        <div role="status">
          <p>
            Found <strong>{parsed.problems.length}</strong> problems in {parsed.fileName}:{' '}
            {solvedCount} solved, {parsed.problems.length - solvedCount} to do.
          </p>
          <button type="button" className="btn btn-primary" onClick={handleImport} disabled={busy}>
            {busy ? 'Importing…' : `Import ${parsed.problems.length} problems`}
          </button>
        </div>
      )}

      {result && (
        <div role="status" className="import-result">
          <p>
            <strong>Added {result.added}</strong>, skipped {result.skipped} (already in your log),{' '}
            {result.errors.length} with errors.
          </p>
          {result.errors.length > 0 && (
            <ul className="import-errors">
              {result.errors.map((error) => (
                <li key={error.row}>
                  Row {error.row}
                  {sentRows[error.row - 1]?.title ? ` (${sentRows[error.row - 1].title})` : ''}:{' '}
                  {error.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
          Close
        </button>
      </div>
    </section>
  )
}

export default ImportPanel
