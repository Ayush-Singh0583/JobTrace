import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getDrives, deleteDrive, updateStage } from '../api/drives'
import { STAGES } from '../constants'
import { capConfirmText, needsCapConfirm } from '../utils/cap'
import { formatStage } from '../utils/format'
import DriveRow from '../components/DriveRow'
import ConfirmDialog from '../components/ConfirmDialog'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import EmptyState from '../components/EmptyState'

function DrivesPage() {
  // The stage filter lives in the URL (/drives?stage=applied), so it survives a refresh,
  // the back button, and links from the dashboard. A stage we do not know counts as "all".
  const [searchParams, setSearchParams] = useSearchParams()
  const urlStage = searchParams.get('stage')
  const stage = STAGES.includes(urlStage) ? urlStage : '' // '' means "all stages"

  const [drives, setDrives] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0) // bump this number to load again

  const [driveToDelete, setDriveToDelete] = useState(null) // the drive the delete dialog is about
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [driveToApply, setDriveToApply] = useState(null) // the drive the 8 LPA dialog is about
  const [updatingId, setUpdatingId] = useState(null) // id of the drive whose stage is being saved
  const [actionError, setActionError] = useState('') // error from "Mark as applied"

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
    setSearchParams(newStage ? { stage: newStage } : {})
  }

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount(reloadCount + 1)
  }

  function removeFromList(id) {
    setDrives(drives.filter((drive) => drive._id !== id))
  }

  // ----- Delete -----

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
      removeFromList(driveToDelete._id)
      setDriveToDelete(null)
    } catch (err) {
      if (err.status === 404) {
        // The drive is already gone (deleted in another tab, say). That is what the user
        // wanted, so just remove the stale row and close the dialog.
        removeFromList(driveToDelete._id)
        setDriveToDelete(null)
      } else {
        setDeleteError(err.message)
      }
    } finally {
      setDeleting(false)
    }
  }

  // ----- Mark as applied -----

  // Saves the new stage, then updates the list on screen.
  async function applyDrive(drive) {
    setUpdatingId(drive._id)
    setActionError('')
    try {
      const updated = await updateStage(drive._id, 'applied')
      const replaced = drives.map((d) => (d._id === updated._id ? updated : d))
      // If a stage filter is on, the drive may no longer belong in this list.
      setDrives(stage ? replaced.filter((d) => d.stage === stage) : replaced)
    } catch (err) {
      setActionError(err.message)
    } finally {
      setUpdatingId(null)
    }
  }

  // "Mark as applied" was clicked. Ask first if the drive is at or above the cap.
  function handleMarkApplied(drive) {
    setActionError('')
    if (needsCapConfirm(drive.isAboveCap, drive.stage, 'applied')) {
      setDriveToApply(drive)
    } else {
      applyDrive(drive)
    }
  }

  function handleConfirmApply() {
    const drive = driveToApply
    setDriveToApply(null)
    applyDrive(drive)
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
          <DriveRow
            key={drive._id}
            drive={drive}
            onDelete={openDeleteDialog}
            onMarkApplied={handleMarkApplied}
            isUpdating={updatingId === drive._id}
          />
        ))}
      </ul>
    )
  }

  // Words for the 8 LPA dialog (empty until a drive is chosen).
  const applyText = driveToApply
    ? capConfirmText(driveToApply.company, driveToApply.ctcLPA)
    : { title: '', message: '', confirmLabel: '' }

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

      {actionError && <ErrorMessage message={actionError} />}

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

      <ConfirmDialog
        open={driveToApply !== null}
        title={applyText.title}
        message={applyText.message}
        confirmLabel={applyText.confirmLabel}
        onConfirm={handleConfirmApply}
        onCancel={() => setDriveToApply(null)}
      />
    </section>
  )
}

export default DrivesPage
