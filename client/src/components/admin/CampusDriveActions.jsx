import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { changeCampusDriveStatus, deleteCampusDrive } from '../../api/admin'
import ConfirmDialog from '../ConfirmDialog'

// What each action does, in the words of its confirm dialog.
const ACTIONS = {
  delete: {
    title: 'Delete this draft?',
    message: 'Nobody can see a draft yet, so nothing else is affected. Once a drive is published it can only be closed or cancelled, and archived.',
    label: 'Delete draft',
  },
  publish: {
    title: 'Publish this drive?',
    message: 'Every student can see it on their Campus drives page and track it.',
    label: 'Publish',
    done: 'Published. Students can now see and track it.',
  },
  close: {
    title: 'Close this drive?',
    message: 'Applications are over. Students who track it will see "Closed", and nobody new can track it. A closed drive cannot be edited.',
    label: 'Close drive',
    done: 'Closed. Students who track it can see that.',
  },
  cancel: {
    title: 'Cancel this drive?',
    message: 'The company called it off. Students who track it will see "Cancelled", and nobody new can track it. A cancelled drive cannot be edited.',
    label: 'Cancel drive',
    done: 'Cancelled. Students who track it can see that.',
  },
  archive: {
    title: 'Archive this drive?',
    message: 'It disappears from your normal list (you can still show archived drives). Students who track it keep their entry.',
    label: 'Archive',
    done: 'Archived.',
  },
}

function CampusDriveActions({ drive, onChanged }) {
  const navigate = useNavigate()
  const [action, setAction] = useState('') // 'publish', 'close', 'cancel', 'archive', 'delete' or ''
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const busyRef = useRef(false) // stops a double click running the action twice

  function ask(name) {
    setDialogError('')
    setAction(name)
  }

  async function handleConfirm() {
    if (busyRef.current) return
    busyRef.current = true
    setDialogBusy(true)
    setDialogError('')
    try {
      if (action === 'delete') {
        await deleteCampusDrive(drive._id)
        navigate('/admin/drives', { replace: true })
        return
      }
      await changeCampusDriveStatus(drive._id, action)
      onChanged(ACTIONS[action].done)
      setAction('')
    } catch (err) {
      setDialogError(err.message)
    } finally {
      busyRef.current = false
      setDialogBusy(false)
    }
  }

  const dialog = ACTIONS[action]
  return (
    <div className="form-actions">
      {drive.status === 'draft' && (
        <>
          <button type="button" className="btn btn-primary" onClick={() => ask('publish')}>
            Publish
          </button>
          <button type="button" className="btn btn-danger-outline" onClick={() => ask('delete')}>
            Delete draft
          </button>
        </>
      )}
      {drive.status === 'published' && (
        <>
          <button type="button" className="btn btn-secondary" onClick={() => ask('close')}>
            Close
          </button>
          <button type="button" className="btn btn-danger-outline" onClick={() => ask('cancel')}>
            Cancel drive
          </button>
        </>
      )}
      {(drive.status === 'closed' || drive.status === 'cancelled') && !drive.isArchived && (
        <button type="button" className="btn btn-secondary" onClick={() => ask('archive')}>
          Archive
        </button>
      )}
      <ConfirmDialog
        danger={action === 'cancel' || action === 'delete'}
        open={Boolean(dialog)}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        confirmLabel={dialog?.label ?? ''}
        busy={dialogBusy}
        error={dialogError}
        onConfirm={handleConfirm}
        onCancel={() => setAction('')}
      />
    </div>
  )
}

export default CampusDriveActions
