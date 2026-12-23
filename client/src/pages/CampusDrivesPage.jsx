import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { applyToCampusDrive, getCampusDrives, trackCampusDrive, withdrawFromCampusDrive } from '../api/campusDrives'
import { getProfile } from '../api/profile'
import CapWarning from '../components/CapWarning'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import ConfirmDialog from '../components/ConfirmDialog'
import ShareConfirmDialog from '../components/ShareConfirmDialog'
import { eligibilityText } from '../utils/campus'
import { formatDate } from '../utils/format'

// The drives the placement office published, newest first.
//   Track                 adds the drive to the student's own Drives list (stage "interested").
//   Apply via placement   sends the office a copy of the student's profile (after they confirm exactly
//                         what is shared), tracks the drive and moves it to "applied".
//   Withdraw              takes the application back until the deadline.
// The details stay with the office, so a change made there reaches everyone who tracks the drive.
function CampusDrivesPage() {
  const [drives, setDrives] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [trackingId, setTrackingId] = useState(null) // the drive being tracked right now
  const [actionError, setActionError] = useState('')
  const trackingRef = useRef(false) // changes instantly, so a double click cannot track twice
  const [applyDrive, setApplyDrive] = useState(null) // the drive in the "share your details" dialog
  const [withdrawDrive, setWithdrawDrive] = useState(null) // the drive in the "withdraw" dialog
  const [profileInfo, setProfileInfo] = useState(null) // { profile, email } shown in the share dialog
  const [dialogBusy, setDialogBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const dialogRef = useRef(false) // like trackingRef, for the two dialogs

  useEffect(() => {
    let ignore = false
    getCampusDrives()
      .then((data) => {
        if (!ignore) {
          setDrives(data)
          setError('')
        }
      })
      .catch((err) => {
        if (!ignore) setError(err.message)
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [reloadCount])

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount((n) => n + 1)
  }

  async function handleTrack(drive) {
    if (trackingRef.current) return
    trackingRef.current = true
    setTrackingId(drive._id)
    setActionError('')
    try {
      const mine = await trackCampusDrive(drive._id)
      setDrives((list) => list.map((d) => (d._id === drive._id ? { ...d, tracked: mine._id } : d)))
    } catch (err) {
      if (err.status === 409 || err.status === 404) {
        // Already tracked, or closed meanwhile: show the real state of the list.
        setActionError(err.message)
        setReloadCount((n) => n + 1)
      } else {
        setActionError(err.message)
      }
    } finally {
      trackingRef.current = false
      setTrackingId(null)
    }
  }

  // "Apply via placement office" opens the dialog that shows exactly what will be shared.
  async function openApply(drive) {
    setActionError('')
    setDialogError('')
    try {
      const info = await getProfile() // the newest saved profile, in case it was edited in another tab
      if (!info.isComplete) {
        setActionError('Complete your profile first: the placement office needs your name, USN, branch, phone, CGPA and 10th and 12th percentages')
        return
      }
      setProfileInfo(info)
      setApplyDrive(drive)
    } catch (err) {
      setActionError(err.message)
    }
  }

  async function confirmApply(confirmAboveCap) {
    if (dialogRef.current) return
    dialogRef.current = true
    setDialogBusy(true)
    setDialogError('')
    try {
      const result = await applyToCampusDrive(applyDrive._id, confirmAboveCap)
      setDrives((list) =>
        list.map((d) =>
          d._id === applyDrive._id
            ? { ...d, tracked: result.drive._id, application: 'applied', applyBlockedReason: null }
            : d
        )
      )
      setApplyDrive(null)
    } catch (err) {
      setDialogError(err.message)
      // The office may have raised the CTC while the dialog was open. Show the warning before retrying.
      if (err.details?.confirmAboveCap) setApplyDrive({ ...applyDrive, isAboveCap: true })
      if (err.status === 409 || err.status === 404) setReloadCount((n) => n + 1)
    } finally {
      dialogRef.current = false
      setDialogBusy(false)
    }
  }

  async function confirmWithdraw() {
    if (dialogRef.current) return
    dialogRef.current = true
    setDialogBusy(true)
    setDialogError('')
    try {
      await withdrawFromCampusDrive(withdrawDrive._id)
      setDrives((list) => list.map((d) => (d._id === withdrawDrive._id ? { ...d, application: 'withdrawn' } : d)))
      // The stage went back to "interested", so reload to get the reason text for applying again.
      setReloadCount((n) => n + 1)
      setWithdrawDrive(null)
    } catch (err) {
      setDialogError(err.message)
    } finally {
      dialogRef.current = false
      setDialogBusy(false)
    }
  }

  function closeDialogs() {
    setApplyDrive(null)
    setWithdrawDrive(null)
    setDialogError('')
  }

  let content
  if (loading) {
    content = <Loading message="Loading campus drives…" />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else if (drives.length === 0) {
    content = (
      <EmptyState title="No campus drives yet" message="When the placement office publishes a drive, it appears here.">
        <Link to="/drives" className="btn btn-secondary">
          Go to my drives
        </Link>
      </EmptyState>
    )
  } else {
    content = (
      <ul className="drive-list">
        {drives.map((drive) => (
          <li key={drive._id} className="drive-row">
            <div className="drive-main">
              <h2 className="drive-company">{drive.company}</h2>
              <p className="drive-role">{drive.role}</p>
            </div>

            <div className="drive-actions">
              {drive.tracked ? (
                <Link to={`/drives/${drive.tracked}`} className="btn btn-secondary">
                  Tracking: view
                </Link>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleTrack(drive)}
                  disabled={trackingId !== null}
                  aria-label={`Track ${drive.company}, ${drive.role}`}
                >
                  {trackingId === drive._id ? 'Tracking…' : 'Track'}
                </button>
              )}
              {drive.application === 'applied' ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setDialogError('')
                    setWithdrawDrive(drive)
                  }}
                  aria-label={`Withdraw application to ${drive.company}, ${drive.role}`}
                >
                  Withdraw
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => openApply(drive)}
                  disabled={Boolean(drive.applyBlockedReason)}
                  aria-label={`Apply via placement office to ${drive.company}, ${drive.role}`}
                >
                  Apply via placement office
                </button>
              )}
            </div>
            {drive.application === 'applied' && (
              <p className="apply-status apply-status-done" role="status">
                You applied through the placement office.
              </p>
            )}
            {drive.application !== 'applied' && drive.applyBlockedReason && (
              <p className="apply-status">
                {drive.applyBlockedReason}
                {/Complete your profile/.test(drive.applyBlockedReason) && (
                  <>
                    {' '}
                    <Link to="/profile">Go to your profile</Link>
                  </>
                )}
              </p>
            )}
            {drive.application === 'withdrawn' && !drive.applyBlockedReason && (
              <p className="apply-status">You withdrew your application. You can apply again.</p>
            )}

            {drive.isAboveCap && (
              <div className="drive-cap">
                <CapWarning />
              </div>
            )}

            <ul className="drive-meta">
              <li>Apply by {formatDate(drive.applyDeadline)}</li>
              <li>{drive.ctcLPA != null ? `${drive.ctcLPA} LPA` : 'CTC not announced'}</li>
              {drive.stipendPerMonth != null && <li>₹{drive.stipendPerMonth} / month stipend</li>}
              {drive.hasCodingTest && <li>Coding test{drive.testDate ? ` on ${formatDate(drive.testDate)}` : ''}</li>}
            </ul>
            <p className="drive-eligibility">{eligibilityText(drive.eligibility)}</p>
            {drive.description && <p className="drive-description">{drive.description}</p>}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section>
      <div className="page-header">
        <h1>Campus drives</h1>
      </div>
      <p className="card-note">
        Published by the placement office. Track a drive to follow its stage and keep notes. The details are kept up
        to date by the office.
      </p>
      {actionError && <ErrorMessage message={actionError} />}
      {content}

      <ShareConfirmDialog
        open={applyDrive !== null}
        drive={applyDrive}
        profile={profileInfo?.profile}
        email={profileInfo?.email}
        busy={dialogBusy}
        error={dialogError}
        onConfirm={confirmApply}
        onCancel={closeDialogs}
      />
      <ConfirmDialog
        danger
        open={withdrawDrive !== null}
        title="Withdraw your application?"
        message={
          withdrawDrive
            ? `The placement office will no longer see your details for ${withdrawDrive.company} – ${withdrawDrive.role}. The drive stays in your drives, moved back to Interested. You can apply again until the deadline.`
            : ''
        }
        confirmLabel="Withdraw application"
        busy={dialogBusy}
        error={dialogError}
        onConfirm={confirmWithdraw}
        onCancel={closeDialogs}
      />
    </section>
  )
}

export default CampusDrivesPage
