import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { deleteSet, publishSet, unpublishSet } from '../../api/admin'
import useAdminSet from '../../hooks/useAdminSet'
import useCreated from '../../hooks/useCreated'
import ConfirmDialog from '../../components/ConfirmDialog'
import ErrorMessage from '../../components/ErrorMessage'
import Loading from '../../components/Loading'
import PublishStatus from '../../components/admin/PublishStatus'
import SetDetailsForm from '../../components/admin/SetDetailsForm'
import SetQuestions from '../../components/admin/SetQuestions'
import SetStats from '../../components/admin/SetStats'

// One problem set: its details, statistics, publish buttons and the table of questions.
function AdminSetPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const created = useCreated()

  const { set, stats, missing, error, pollError, statsError, running, reload, update } = useAdminSet(id)

  // A note after creating a set ("Created with 80 questions...") and after publishing.
  const [notice, setNotice] = useState(
    created ? `Set created with ${created.count} questions. It is a draft: nobody has it yet.` : '',
  )
  const [rowErrors] = useState(created?.errors ?? [])

  const [dialog, setDialog] = useState('') // '', 'publish' or 'delete'
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [unpublishing, setUnpublishing] = useState(false)
  const [actionError, setActionError] = useState('')
  const busyRef = useRef(false) // stops a double click on a dialog button running the action twice

  // Runs one action behind a confirm dialog or button, with a guard against a double click.
  async function runGuarded(action, onError) {
    if (busyRef.current) return false
    busyRef.current = true
    try {
      await action()
      return true
    } catch (err) {
      if (err.status === 409 && dialog !== 'delete') {
        // Another admin may have started publishing since this page loaded.
        setDialog('')
        reload()
      } else {
        onError(err.message)
      }
      return false
    } finally {
      busyRef.current = false
    }
  }

  async function handlePublish() {
    setDialogBusy(true)
    setDialogError('')
    setActionError('')
    const ok = await runGuarded(async () => {
      const result = await publishSet(id)
      update(result.set)
    }, setDialogError)
    setDialogBusy(false)
    if (ok) {
      setDialog('')
      setNotice('')
    }
  }

  async function handleUnpublish() {
    setActionError('')
    setUnpublishing(true)
    const ok = await runGuarded(async () => {
      const saved = await unpublishSet(id)
      update(saved)
    }, setActionError)
    setUnpublishing(false)
    if (ok) {
      setNotice('Unpublished. New accounts will not get it, and users keep what they already have.')
      reload()
    }
  }

  async function handleDeleteSet() {
    setDialogBusy(true)
    setDialogError('')
    const ok = await runGuarded(() => deleteSet(id), setDialogError)
    setDialogBusy(false)
    if (ok) navigate('/admin/sets', { replace: true })
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={missing ? undefined : reload}
        backTo={missing ? '/admin/sets' : undefined}
        backLabel="Back to problem sets"
      />
    )
  }
  if (!set) return <Loading />

  return (
    <div>
      <p>
        <Link to="/admin/sets">← Back to problem sets</Link>
      </p>
      <div className="page-header">
        <h1>
          {set.name} <span className={set.isPublished ? 'badge badge-offer' : 'badge'}>{set.isPublished ? 'Published' : 'Draft'}</span>
        </h1>
        <div className="form-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => { setDialogError(''); setDialog('publish') }}
            disabled={running || unpublishing || set.items.length === 0}
          >
            {running ? 'Publishing…' : set.isPublished ? 'Publish again' : 'Publish'}
          </button>
          {set.isPublished && (
            <button type="button" className="btn btn-secondary" onClick={handleUnpublish} disabled={running || unpublishing}>
              {unpublishing ? 'Unpublishing…' : 'Unpublish'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => { setDialogError(''); setDialog('delete') }}
            disabled={set.isPublished}
            title={set.isPublished ? 'Unpublish the set before deleting it' : undefined}
          >
            Delete
          </button>
        </div>
      </div>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {set.isPublished && <PublishStatus job={set.publishJob} />}
      {running && pollError && <ErrorMessage message={pollError} />}
      {actionError && <ErrorMessage message={actionError} />}
      {rowErrors.length > 0 && (
        <div className="error-box" role="alert">
          <p>{rowErrors.length} rows were left out of the set:</p>
          <ul className="import-errors">
            {rowErrors.map((row) => (
              <li key={row.row}>
                Row {row.row}: {row.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <SetDetailsForm
        key={id}
        set={set}
        onSaved={(details) => {
          update(details)
          setNotice('Details saved.')
        }}
      />

      {statsError ? <ErrorMessage message={statsError} onRetry={reload} /> : stats && <SetStats stats={stats} running={running} />}

      <SetQuestions
        id={id}
        items={set.items}
        onChanged={(message) => {
          setNotice(message)
          reload()
        }}
      />

      <ConfirmDialog
        open={dialog === 'publish'}
        title={set.isPublished ? `Publish "${set.name}" again?` : `Publish "${set.name}"?`}
        message={`This reaches ${set.usersTotal} ${set.usersTotal === 1 ? 'user' : 'users'}. Each one gets the ${set.items.length} questions as to-do problems. Users who already have a problem with the same title are skipped, and nobody's progress is changed.`}
        confirmLabel={set.isPublished ? 'Publish again' : 'Publish'}
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handlePublish}
        onCancel={() => setDialog('')}
      />
      <ConfirmDialog
        danger
        open={dialog === 'delete'}
        title={`Delete "${set.name}"?`}
        message="The set is deleted for good. Users who received it keep their problems."
        confirmLabel="Delete set"
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handleDeleteSet}
        onCancel={() => setDialog('')}
      />
    </div>
  )
}

export default AdminSetPage
