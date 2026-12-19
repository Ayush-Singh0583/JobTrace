import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getOverview } from '../../api/admin'
import ErrorMessage from '../../components/ErrorMessage'
import Loading from '../../components/Loading'

// The admin's home: four totals. They are counts only: the office never sees who the students are
// or what they track.
function AdminOverviewPage() {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false
    getOverview()
      .then((data) => {
        if (!ignore) {
          setOverview(data)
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

  let content
  if (loading) {
    content = <Loading />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else {
    content = (
      <>
        <ul className="practice-tiles">
          <li className="practice-tile">
            <span className="stage-count">{overview.students}</span>
            <span className="practice-tile-label">Students</span>
          </li>
          <li className="practice-tile">
            <span className="stage-count">{overview.publishedDrives}</span>
            <span className="practice-tile-label">Published drives</span>
          </li>
          <li className="practice-tile">
            <span className="stage-count">{overview.problemSets}</span>
            <span className="practice-tile-label">Problem sets</span>
          </li>
          <li className="practice-tile">
            <span className="stage-count">{overview.applications}</span>
            <span className="practice-tile-label">Applications</span>
          </li>
        </ul>
        <p className="card-note">
          Totals only. The placement office never sees a student's drives, stages, notes or problems.
        </p>
        <div className="form-actions">
          <Link to="/admin/drives/new" className="btn btn-primary">
            New campus drive
          </Link>
          <Link to="/admin/sets/new" className="btn btn-secondary">
            New problem set from CSV
          </Link>
        </div>
      </>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h1>Overview</h1>
      </div>
      {content}
    </div>
  )
}

export default AdminOverviewPage
