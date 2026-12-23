import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDrivePrep } from '../api/drives'
import { formatTestCountdown } from '../utils/format'
import ErrorMessage from './ErrorMessage'
import Loading from './Loading'
import WeakestTopics from './WeakestTopics'

// "Get ready for the coding test": days left and the topics to practise first.
// The detail page only shows this for drives that have a coding test.
// This is the one place where the drive section reaches into the practice section.
function PrepPanel({ driveId, isCampus }) {
  const [prep, setPrep] = useState(null) // { weakestTopics, daysToTest }
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let ignore = false // stops an old answer from overwriting a newer one

    getDrivePrep(driveId)
      .then((data) => {
        if (!ignore) setPrep(data)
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
  }, [driveId, reloadCount])

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount(reloadCount + 1)
  }

  let content
  if (loading) {
    content = <Loading message="Loading prep…" />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else {
    content = (
      <>
        {/* daysToTest is null when the drive has no test date (the "empty" case). */}
        <p className="prep-countdown">
          {prep.daysToTest === null
            ? isCampus
              ? 'The placement office has not announced a test date yet.'
              : 'No test date yet. Edit this drive to add one and see a countdown.'
            : formatTestCountdown(prep.daysToTest)}
        </p>
        <h3>Your {prep.weakestTopics.length} weakest topics</h3>
        <WeakestTopics topics={prep.weakestTopics} />
        <Link to="/practice" className="btn btn-secondary">
          Open practice overview
        </Link>
      </>
    )
  }

  return (
    <section className="prep-panel" aria-labelledby="prep-heading">
      <h2 id="prep-heading">Coding test prep</h2>
      {content}
    </section>
  )
}

export default PrepPanel
