import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDrives, deleteDrive } from '../api/drives'
import { STAGES } from '../constants'
import { formatStage } from '../utils/format'
import DriveRow from '../components/DriveRow'
import ConfirmDialog from '../components/ConfirmDialog'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'

function DrivesPage() {
  const [drives, setDrives] = useState([])
  const [stage, setStage] = useState('') // '' means "all stages"
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0) // bump this number to load again

  const [driveToDelete, setDriveToDelete] = useState(null) // the drive the dialog is about
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Load the list on first render, and again whenever the stage filter changes
  // or the user clicks "Try again" (reloadCount changes).
  useEffect(() => {
    let ignore = false // becomes true if this effect is replaced before the answer arrives

    getDrives(stage)
      .then((data) => {
        if (!ignore) setDrives(data)
      })
      .catch((err) => {
        if (!ignore) setError(err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })

    // Cleanup: if the filter changes quickly, the older request must not overwrite the newer one.
    return () => {
      ignore = true
    }
  }, [stage, reloadCount])

  // Loading starts at true. Whenever we ask for the list again, we switch it back on here
  // (in the event handler), and the effect above does the actual fetch.
  function changeStage(newStage) {
    setLoading(true)
    setError('')
    setStage(newStage)
  }

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount(reloadCount + 1)
  }

  function openDeleteDialog(drive) {
    setDeleteError('')
    setDriveToDelete(drive)
  }

  async function handleConfirmDelete() {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteDrive(driveToDelete._id)
      // Remove it from the list on screen, so we don't need to ask the server again.
      setDrives(drives.filter((drive) => drive._id !== driveToDelete._id))
      setDriveToDelete(null)
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  // Decide what to show under the heading. Order matters: loading, then error, then empty, then list.
  let content
  if (loading) {
    content = <Loading message="Loading drives…" />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else if (drives.length === 0 && stage) {
    content = (
      <EmptyState
        title={`No drives in "${formatStage(stage)}"`}
        message="Try another stage, or show all your drives."
      >
        <button type="button" className="btn btn-secondary" onClick={() => changeStage('')}>
          Show all drives
        </button>
      </EmptyState>
    )
  } else if (drives.length === 0) {
    content = (
      <EmptyState title="No drives yet" message="Add the first placement drive you want to track.">
        <Link to="/drives/new" className="btn btn-primary">
          Add your first drive
        </Link>
      </EmptyState>
    )
  } else {
    content = (
      <ul className="drive-list">
        {drives.map((drive) => (
          <DriveRow key={drive._id} drive={drive} onDelete={openDeleteDialog} />
        ))}
      </ul>
    )
  }

  return (
    <section>
      <div className="page-header">
        <h1>Drives</h1>
        <Link to="/drives/new" className="btn btn-primary">
          Add drive
        </Link>
      </div>

      <div className="filter">
        <label htmlFor="stage-filter">Stage</label>
        <select id="stage-filter" value={stage} onChange={(event) => changeStage(event.target.value)}>
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {formatStage(s)}
            </option>
          ))}
        </select>
      </div>

      {content}

      <ConfirmDialog
        open={driveToDelete !== null}
        title="Delete this drive?"
        message={
          driveToDelete
            ? `${driveToDelete.company} – ${driveToDelete.role} will be removed. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete drive"
        busy={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDriveToDelete(null)}
      />
    </section>
  )
}

export default DrivesPage
