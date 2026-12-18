import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProblems, getProblemStats } from '../api/problems'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import ProblemRow from '../components/ProblemRow'
import TopicStats from '../components/TopicStats'
import WeakestTopics from '../components/WeakestTopics'

const RECENT_COUNT = 5 // how many problems the "Recent problems" list shows

// The practice overview (/practice): how much you have solved, where you are weak, what you did lately.
// It is the practice section's own dashboard and uses only problem data. The list, the form and
// editing are on the Problems page.
function PracticePage() {
  const [stats, setStats] = useState(null) // { totalSolved, byLevel, byTopic, weakestTopics }
  const [recent, setRecent] = useState([]) // the newest few problems
  const [problemCount, setProblemCount] = useState(0) // every problem, solved or attempted
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  // Ask for the stats and the problems at the same time. Promise.all waits for both and fails
  // if either fails, so one loading flag and one error are enough (same idea as DashboardPage).
  useEffect(() => {
    let ignore = false // stops an older, slower answer from overwriting a newer one

    Promise.all([getProblemStats(), getProblems()])
      .then(([statsData, problems]) => {
        if (!ignore) {
          setStats(statsData)
          // The server sends newest first, so the first few are the most recent.
          setRecent(problems.slice(0, RECENT_COUNT))
          setProblemCount(problems.length)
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
    content = <Loading message="Loading practice overview…" />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else if (problemCount === 0) {
    content = (
      <EmptyState title="No problems logged yet" message="Log your first problem to see your progress here.">
        <Link to="/practice/problems" className="btn btn-primary">
          Log a problem
        </Link>
      </EmptyState>
    )
  } else {
    content = (
      <>
        <section className="dashboard-section">
          <h2>Solved</h2>
          <ul className="practice-tiles">
            <li className="practice-tile">
              <span className="stage-count">{stats.totalSolved}</span>
              <span className="practice-tile-label">Total solved</span>
            </li>
            <li className="practice-tile">
              <span className="stage-count">{stats.byLevel.easy}</span>
              <span className="practice-tile-label">Easy</span>
            </li>
            <li className="practice-tile">
              <span className="stage-count">{stats.byLevel.medium}</span>
              <span className="practice-tile-label">Medium</span>
            </li>
            <li className="practice-tile">
              <span className="stage-count">{stats.byLevel.hard}</span>
              <span className="practice-tile-label">Hard</span>
            </li>
          </ul>
        </section>

        <section className="dashboard-section">
          <h2>Weakest topics</h2>
          <div className="card">
            {stats.totalSolved === 0 && (
              <p className="card-note">You have not solved a problem yet. A good place to start:</p>
            )}
            <WeakestTopics topics={stats.weakestTopics} />
          </div>
        </section>

        <section className="dashboard-section">
          <h2>Solved by topic</h2>
          <TopicStats stats={stats} />
        </section>

        <section className="dashboard-section">
          <h2>Recent problems</h2>
          <ul className="problem-list">
            {recent.map((problem) => (
              <ProblemRow key={problem._id} problem={problem} />
            ))}
          </ul>
          <Link to="/practice/problems" className="back-link">
            See all problems →
          </Link>
        </section>
      </>
    )
  }

  return (
    <section>
      <div className="page-header">
        <h1>Practice</h1>
        <Link to="/practice/problems" className="btn btn-primary">
          Log a problem
        </Link>
      </div>
      {content}
    </section>
  )
}

export default PracticePage
