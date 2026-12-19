import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  addSetItem,
  deleteSet,
  deleteSetItem,
  getSet,
  getSetStats,
  publishSet,
  unpublishSet,
  updateSet,
  updateSetItem,
} from '../../api/admin'
import ConfirmDialog from '../../components/ConfirmDialog'
import EmptyState from '../../components/EmptyState'
import ErrorMessage from '../../components/ErrorMessage'
import Loading from '../../components/Loading'
import SetItemForm from '../../components/admin/SetItemForm'
import SetStats from '../../components/admin/SetStats'
import { formatLevel, formatTopic } from '../../utils/format'

// One problem set: its details, statistics, publish buttons and the table of questions.
function AdminSetPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  const [set, setSet] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false) // the set does not exist (bad or unknown id)
  const [reloadCount, setReloadCount] = useState(0)

  // A note after creating a set ("Created with 80 questions...") and after publishing.
  const created = location.state?.created
  const [notice, setNotice] = useState(
    created ? `Set created with ${created.count} questions. It is a draft: nobody has it yet.` : '',
  )
  const [rowErrors] = useState(created?.errors ?? [])

  const [details, setDetails] = useState(null) // { name, description, autoAssignNewUsers } being edited
  const [detailsError, setDetailsError] = useState('')
  const [detailsFieldErrors, setDetailsFieldErrors] = useState({})
  const [savingDetails, setSavingDetails] = useState(false)

  const [editing, setEditing] = useState(null) // an item being edited, 'new' for the add form, or null
  const [itemToRemove, setItemToRemove] = useState(null)
  const [dialog, setDialog] = useState('') // '', 'publish' or 'delete'
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [actionError, setActionError] = useState('')
  const busyRef = useRef(false) // stops a double click on a dialog button running the action twice

  useEffect(() => {
    let ignore = false
    Promise.all([getSet(id), getSetStats(id)])
      .then(([setData, statsData]) => {
        if (ignore) return
        setSet(setData)
        setStats(statsData)
        setDetails({
          name: setData.name,
          description: setData.description ?? '',
          autoAssignNewUsers: setData.autoAssignNewUsers,
        })
        setError('')
      })
      .catch((err) => {
        if (ignore) return
        const isMissing = err.status === 400 || err.status === 404
        setMissing(isMissing)
        setError(isMissing ? 'This set could not be found. It may have been deleted.' : err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [id, reloadCount])

  function reload() {
    setReloadCount((n) => n + 1)
  }

  // Runs one action behind a confirm dialog or button, with a guard against a double click.
  async function runGuarded(action, onError) {
    if (busyRef.current) return false
    busyRef.current = true
    try {
      await action()
      return true
    } catch (err) {
      onError(err.message)
      return false
    } finally {
      busyRef.current = false
    }
  }

  async function handleSaveDetails(event) {
    event.preventDefault()
    setDetailsError('')
    setDetailsFieldErrors({})
    setSavingDetails(true)
    try {
      const saved = await updateSet(id, details)
      setSet({ ...set, ...saved })
      setNotice('Details saved.')
    } catch (err) {
      if (err.details && typeof err.details === 'object') setDetailsFieldErrors(err.details)
      else setDetailsError(err.message)
    } finally {
      setSavingDetails(false)
    }
  }

  async function handleItemSubmit(payload) {
    if (editing === 'new') {
      await addSetItem(id, payload)
    } else {
      await updateSetItem(id, editing._id, payload)
    }
    setEditing(null)
    setNotice(editing === 'new' ? 'Question added.' : 'Question saved.')
    reload()
  }

  async function handleRemoveItem() {
    setDialogBusy(true)
    setDialogError('')
    const ok = await runGuarded(() => deleteSetItem(id, itemToRemove._id), setDialogError)
    setDialogBusy(false)
    if (ok) {
      setItemToRemove(null)
      setNotice('Question removed from the set. Users who already have it keep it.')
      reload()
    }
  }

  async function handlePublish() {
    setDialogBusy(true)
    setDialogError('')
    let result
    const ok = await runGuarded(async () => {
      result = await publishSet(id)
    }, setDialogError)
    setDialogBusy(false)
    if (ok) {
      setDialog('')
      setNotice(
        `Published to ${result.users} users: ${result.added} problems added` +
          (result.skipped > 0 ? `, ${result.skipped} skipped because the user already had them.` : '.'),
      )
      reload()
    }
  }

  async function handleUnpublish() {
    setActionError('')
    const ok = await runGuarded(() => unpublishSet(id), setActionError)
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

  if (loading) return <Loading />
  if (error) {
    return (
      <div>
        <ErrorMessage message={error} onRetry={missing ? undefined : () => { setLoading(true); reload() }} backTo={missing ? '/admin/sets' : undefined} />
      </div>
    )
  }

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
          <button type="button" className="btn btn-primary" onClick={() => { setDialogError(''); setDialog('publish') }} disabled={set.items.length === 0}>
            {set.isPublished ? 'Publish again' : 'Publish'}
          </button>
          {set.isPublished && (
            <button type="button" className="btn btn-secondary" onClick={handleUnpublish}>
              Unpublish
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

      <section className="dashboard-section">
        <h2>Details</h2>
        <form className="form" onSubmit={handleSaveDetails} noValidate>
          {detailsError && <ErrorMessage message={detailsError} />}
          <div className="field">
            <label htmlFor="set-name">Name</label>
            <input id="set-name" type="text" value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} aria-invalid={detailsFieldErrors.name ? 'true' : undefined} />
            {detailsFieldErrors.name && <p className="field-error">{detailsFieldErrors.name}</p>}
          </div>
          <div className="field">
            <label htmlFor="set-description">Description</label>
            <textarea id="set-description" rows="2" value={details.description} onChange={(e) => setDetails({ ...details, description: e.target.value })} />
            {detailsFieldErrors.description && <p className="field-error">{detailsFieldErrors.description}</p>}
          </div>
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

      <SetStats stats={stats} />

      <section className="dashboard-section">
        <div className="page-header">
          <h2>Questions ({set.items.length})</h2>
          {editing === null && (
            <button type="button" className="btn btn-secondary" onClick={() => setEditing('new')}>
              Add question
            </button>
          )}
        </div>
        <p className="card-note">
          Changing, adding or removing a question here does not change the problems users already received. Use
          "Publish again" to give users the new questions.
        </p>

        {editing !== null && (
          <SetItemForm
            key={editing === 'new' ? 'new' : editing._id}
            item={editing === 'new' ? null : editing}
            onSubmit={handleItemSubmit}
            onCancel={() => setEditing(null)}
          />
        )}

        {set.items.length === 0 ? (
          <EmptyState title="No questions" message="Add a question, or make a new set from a CSV file." />
        ) : (
          <div className="card table-wrap">
            <table className="problem-table">
              <caption className="visually-hidden">Questions in this set</caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Topic</th>
                  <th scope="col">Question</th>
                  <th scope="col">Difficulty</th>
                  <th scope="col" className="col-companies">Companies</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {set.items.map((item) => (
                  <tr key={item._id}>
                    <td className="col-number">{item.number ?? ''}</td>
                    <td>{formatTopic(item.topic)}</td>
                    <td className="col-question">
                      {item.link ? (
                        <a href={item.link} target="_blank" rel="noopener noreferrer">
                          {item.title}
                        </a>
                      ) : (
                        item.title
                      )}
                    </td>
                    <td>
                      <span className={`pill pill-${item.level}`}>{formatLevel(item.level)}</span>
                    </td>
                    <td className="col-companies">
                      <div className="cell-clamp" title={item.companies}>
                        {item.companies}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn btn-secondary" onClick={() => setEditing(item)} aria-label={`Edit ${item.title}`}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline"
                          onClick={() => { setDialogError(''); setItemToRemove(item) }}
                          aria-label={`Remove ${item.title}`}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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
        open={dialog === 'delete'}
        title={`Delete "${set.name}"?`}
        message="The set is deleted for good. Users who received it keep their problems."
        confirmLabel="Delete set"
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handleDeleteSet}
        onCancel={() => setDialog('')}
      />
      <ConfirmDialog
        open={itemToRemove !== null}
        title="Remove this question?"
        message={itemToRemove ? `"${itemToRemove.title}" is removed from the set. Users who already have it keep it.` : ''}
        confirmLabel="Remove question"
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handleRemoveItem}
        onCancel={() => setItemToRemove(null)}
      />
    </div>
  )
}

export default AdminSetPage
