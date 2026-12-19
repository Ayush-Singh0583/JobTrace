import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCampusDrives, trackCampusDrive } from '../api/campusDrives'
import CapWarning from '../components/CapWarning'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import { eligibilityText } from '../utils/campus'
import { formatDate } from '../utils/format'

// The drives the placement office published, newest first, with a Track button.
// Tracking adds the drive to the student's own Drives list (stage "interested"); the details stay
// with the office, so a change made there reaches everyone who tracks it.
function CampusDrivesPage() {
  const [drives, setDrives] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const [trackingId, setTrackingId] = useState(null) // the drive being tracked right now
  const [actionError, setActionError] = useState('')
  const trackingRef = useRef(false) // changes instantly, so a double click cannot track twice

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

            {drive.tracked ? (
              <Link to={`/drives/${drive.tracked}`} className="btn btn-secondary">
                Tracking: view
              </Link>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleTrack(drive)}
                disabled={trackingId !== null}
                aria-label={`Track ${drive.company}, ${drive.role}`}
              >
                {trackingId === drive._id ? 'Tracking…' : 'Track'}
              </button>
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
    </section>
  )
}

export default CampusDrivesPage
