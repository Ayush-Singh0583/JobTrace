import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listCampusDrives } from '../../api/admin'
import EmptyState from '../../components/EmptyState'
import ErrorMessage from '../../components/ErrorMessage'
import Loading from '../../components/Loading'
import { formatCampusStatus } from '../../utils/campus'
import { formatDate } from '../../utils/format'

// The campus drives the placement office made. Archived drives are hidden unless asked for.
function AdminCampusDrivesPage() {
  const [showArchived, setShowArchived] = useState(false)
  const [drives, setDrives] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false
    listCampusDrives(showArchived)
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
  }, [showArchived, reloadCount])

  function changeArchived(value) {
    setLoading(true)
    setError('')
    setShowArchived(value)
  }

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount((n) => n + 1)
  }

  let content
  if (loading) {
    content = <Loading />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else if (drives.length === 0) {
    content = (
      <EmptyState
        title={showArchived ? 'No archived drives' : 'No campus drives yet'}
        message={showArchived ? 'Drives you archive appear here.' : 'Make a drive, then publish it so students can track it.'}
      >
        {!showArchived && (
          <Link to="/admin/drives/new" className="btn btn-primary">
            New campus drive
          </Link>
        )}
      </EmptyState>
    )
  } else {
    content = (
      <ul className="drive-list">
        {drives.map((drive) => (
          <li key={drive._id} className="drive-row">
            <div className="drive-main">
              <h2 className="drive-company">
                <Link to={`/admin/drives/${drive._id}`}>{drive.company}</Link>
              </h2>
              <p className="drive-role">{drive.role}</p>
            </div>
            <span className={`badge badge-campus-${drive.status}`}>{formatCampusStatus(drive.status)}</span>
            <ul className="drive-meta">
              <li>Apply by {formatDate(drive.applyDeadline)}</li>
              <li>{drive.ctcLPA != null ? `${drive.ctcLPA} LPA` : 'CTC not announced'}</li>
              {drive.hasCodingTest && <li>Coding test</li>}
              <li>
                {drive.studentsTracking} {drive.studentsTracking === 1 ? 'student' : 'students'} tracking
              </li>
            </ul>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h1>Campus drives</h1>
        <Link to="/admin/drives/new" className="btn btn-primary">
          New campus drive
        </Link>
      </div>
      <div className="filter">
        <label htmlFor="archived-filter">Show</label>
        <select id="archived-filter" value={showArchived ? 'archived' : 'active'} onChange={(e) => changeArchived(e.target.value === 'archived')}>
          <option value="active">Active drives</option>
          <option value="archived">Archived drives</option>
        </select>
      </div>
      {content}
    </div>
  )
}

export default AdminCampusDrivesPage
