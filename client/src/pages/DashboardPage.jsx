import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDrives, getUpcoming } from '../api/drives'
import { STAGES } from '../constants'
import { formatStage } from '../utils/format'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import UpcomingList from '../components/UpcomingList'

const UPCOMING_DAYS = 7 // how far ahead the "upcoming deadlines" list looks

function DashboardPage() {
  const [upcoming, setUpcoming] = useState([])
  const [drives, setDrives] = useState([]) // every drive, used for the count per stage
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  // Ask the server for both lists at the same time. Promise.all waits for both,
  // and fails if either one fails, so we only need one loading flag and one error.
  useEffect(() => {
    let ignore = false

    Promise.all([getUpcoming(UPCOMING_DAYS), getDrives()])
      .then(([upcomingDrives, allDrives]) => {
        if (!ignore) {
          setUpcoming(upcomingDrives)
          setDrives(allDrives)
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
    setReloadCount(reloadCount + 1)
  }

  let content
  if (loading) {
    content = <Loading message="Loading dashboard…" />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else if (drives.length === 0) {
    content = (
      <EmptyState title="No drives yet" message="Add a drive to see your deadlines and progress here.">
        <Link to="/drives/new" className="btn btn-primary">
          Add your first drive
        </Link>
      </EmptyState>
    )
  } else {
    content = (
      <>
        <section className="dashboard-section">
          <h2>Upcoming deadlines (next {UPCOMING_DAYS} days)</h2>
          <UpcomingList drives={upcoming} days={UPCOMING_DAYS} />
        </section>

        <section className="dashboard-section">
          <h2>Drives by stage</h2>
          <ul className="stage-tiles">
            {STAGES.map((stage) => (
              <li key={stage}>
                {/* Clicking a tile opens the drives list already filtered to that stage. */}
                <Link to={`/drives?stage=${stage}`} className="stage-tile">
                  <span className="stage-count">
                    {drives.filter((drive) => drive.stage === stage).length}
                  </span>
                  <span className="stage-label">{formatStage(stage)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </>
    )
  }

  return (
    <section>
      <div className="page-header">
        <h1>Dashboard</h1>
        <Link to="/drives/new" className="btn btn-primary">
          Add drive
        </Link>
      </div>
      {content}
    </section>
  )
}

export default DashboardPage
