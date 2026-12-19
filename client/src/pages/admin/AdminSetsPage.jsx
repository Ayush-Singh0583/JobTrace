import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listSets } from '../../api/admin'
import EmptyState from '../../components/EmptyState'
import ErrorMessage from '../../components/ErrorMessage'
import Loading from '../../components/Loading'

// The list of problem sets.
function AdminSetsPage() {
  const [sets, setSets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false // stops an old answer overwriting a newer one
    listSets()
      .then((setsData) => {
        if (ignore) return
        setSets(setsData)
        setError('')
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
        <section className="dashboard-section">
          <h2>Problem sets</h2>
          {sets.length === 0 ? (
            <EmptyState title="No sets yet" message="Upload a CSV sheet to make your first problem set.">
              <Link to="/admin/sets/new" className="btn btn-primary">
                New set from CSV
              </Link>
            </EmptyState>
          ) : (
            <ul className="drive-list">
              {sets.map((set) => (
                <li key={set._id} className="drive-row">
                  <div>
                    <h3 className="drive-company">
                      <Link to={`/admin/sets/${set._id}`}>{set.name}</Link>
                    </h3>
                    <p className="drive-meta">
                      <span>{set.itemCount} questions</span>
                      {set.autoAssignNewUsers && <span>Given to new users automatically</span>}
                    </p>
                  </div>
                  <span className={set.isPublished ? 'badge badge-offer' : 'badge'}>
                    {set.isPublished ? 'Published' : 'Draft'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h1>Problem sets</h1>
        <Link to="/admin/sets/new" className="btn btn-primary">
          New set from CSV
        </Link>
      </div>
      {content}
    </div>
  )
}

export default AdminSetsPage
