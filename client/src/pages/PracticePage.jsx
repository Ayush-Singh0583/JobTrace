import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProblems, getProblemStats } from '../api/problems'
import { LEVELS, TOPICS } from '../constants'
import { formatLevel, formatTopic, percentDone } from '../utils/format'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'
import ProblemRow from '../components/ProblemRow'
import ProgressTable from '../components/ProgressTable'
import WeakestTopics from '../components/WeakestTopics'

const RECENT_COUNT = 5 // how many problems the "Recent problems" list shows

// The practice overview (/practice): how much you have solved, where you are weak, what you did lately.
// It is the practice section's own dashboard and uses only problem data. The list, the form and
// editing are on the Problems page.
function PracticePage() {
  const [stats, setStats] = useState(null) // { totalSolved, byLevel, byTopic, weakestTopics }
  const [recent, setRecent] = useState([]) // the newest few problems
  const [problemCount, setProblemCount] = useState(0) // every problem, whatever its status
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  // Ask for the stats and the problems at the same time. Promise.all waits for both and fails
  // if either fails, so one loading flag and one error are enough (same idea as DashboardPage).
  useEffect(() => {
    let ignore = false // stops an older, slower answer from overwriting a newer one

    Promise.all([getProblemStats(), getProblems()])
      .then(([statsData, problems]) => {
        if (ignore) return
        // An API that was started before the "all" totals existed would crash this page.
        // Say what is wrong instead of showing a blank screen.
        if (!statsData.all) {
          setError('The server is out of date. Stop it and start it again (npm run dev), then try again.')
          return
        }
        setStats(statsData)
        // The server sends newest first. A problem still on the to-do list has no date, so it
        // is not "recent": leave those out.
        setRecent(problems.filter((problem) => problem.status !== 'todo').slice(0, RECENT_COUNT))
        setProblemCount(problems.length)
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
    // Everything below is worked out from the stats: solved counts, and "all" (every status).
    const total = stats.all.total
    const solved = stats.totalSolved
    const levelRows = LEVELS.map((level) => ({
      key: level,
      label: formatLevel(level),
      solved: stats.byLevel[level],
      total: stats.all.byLevel[level],
    }))
    const topicRows = TOPICS.map((topic) => ({
      key: topic,
      label: formatTopic(topic),
      solved: stats.byTopic[topic].total,
      total: stats.all.byTopic[topic],
    }))

    content = (
      <>
        <section className="dashboard-section">
          <h2>Progress</h2>
          <ul className="practice-tiles">
            <li className="practice-tile">
              <span className="stage-count">{solved}</span>
              <span className="practice-tile-label">Solved</span>
            </li>
            <li className="practice-tile">
              <span className="stage-count">{total - solved}</span>
              <span className="practice-tile-label">Remaining</span>
            </li>
            <li className="practice-tile">
              <span className="stage-count">{percentDone(solved, total)}%</span>
              <span className="practice-tile-label">Complete</span>
            </li>
            {levelRows.map((row) => (
              <li className="practice-tile" key={row.key}>
                <span className="stage-count">
                  {row.solved} / {row.total}
                </span>
                <span className="practice-tile-label">{row.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="dashboard-section">
          <h2>Weakest topics</h2>
          <div className="card">
            {solved === 0 && (
              <p className="card-note">You have not solved a problem yet. A good place to start:</p>
            )}
            <WeakestTopics topics={stats.weakestTopics} />
          </div>
        </section>

        <section className="dashboard-section">
          <h2>By difficulty</h2>
          <ProgressTable
            heading="Difficulty"
            caption="Solved and remaining problems per difficulty"
            rows={[...levelRows, { key: 'all', label: 'Total', solved, total, isTotal: true }]}
          />
        </section>

        <section className="dashboard-section">
          <h2>By topic</h2>
          <ProgressTable
            heading="Topic"
            caption="Solved and remaining problems per topic"
            rows={topicRows}
            showBar
          />
        </section>

        {recent.length > 0 && (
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
        )}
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
