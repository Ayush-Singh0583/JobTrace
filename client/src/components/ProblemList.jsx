import { useEffect, useState } from 'react'
import { deleteProblem, getProblems } from '../api/problems'
import { LEVELS, TOPICS } from '../constants'
import { formatLevel, formatTopic } from '../utils/format'
import ConfirmDialog from './ConfirmDialog'
import EmptyState from './EmptyState'
import ErrorMessage from './ErrorMessage'
import Loading from './Loading'
import ProblemRow from './ProblemRow'

// The list of problems with its two filters and the delete confirm.
//   refreshKey  the page changes this number after an add or edit, so the list loads again
//   onEdit      called with the problem when Edit is clicked
//   onChanged   called with the problem's id after a delete, so the page can stop editing it
function ProblemList({ refreshKey, onEdit, onChanged }) {
  const [topic, setTopic] = useState('') // '' means "all topics"
  const [level, setLevel] = useState('') // '' means "all levels"
  const [problems, setProblems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [problemToDelete, setProblemToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Load again when a filter changes, when the page says something changed, or on "Try again".
  // A change from the page (refreshKey) does not show the Loading text: the list just updates.
  useEffect(() => {
    let ignore = false // stops an older, slower answer from overwriting a newer one

    getProblems({ topic, level })
      .then((data) => {
        if (!ignore) {
          setProblems(data)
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
  }, [topic, level, refreshKey, reloadCount])

  // The handlers (not the effect) switch Loading on, as on the drives page.
  function changeTopic(newTopic) {
    setLoading(true)
    setError('')
    setTopic(newTopic)
  }

  function changeLevel(newLevel) {
    setLoading(true)
    setError('')
    setLevel(newLevel)
  }

  function clearFilters() {
    setLoading(true)
    setError('')
    setTopic('')
    setLevel('')
  }

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount(reloadCount + 1)
  }

  function openDeleteDialog(problem) {
    setDeleteError('')
    setProblemToDelete(problem)
  }

  function removeFromList(id) {
    setProblems(problems.filter((problem) => problem._id !== id))
    onChanged(id)
  }

  async function handleConfirmDelete() {
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteProblem(problemToDelete._id)
      removeFromList(problemToDelete._id)
      setProblemToDelete(null)
    } catch (err) {
      if (err.status === 404) {
        // Already deleted somewhere else. The user wanted it gone, so treat it as done.
        removeFromList(problemToDelete._id)
        setProblemToDelete(null)
      } else {
        setDeleteError(err.message)
      }
    } finally {
      setDeleting(false)
    }
  }

  const hasFilter = topic !== '' || level !== ''

  // Loading, then error, then empty, then the list (same order as DrivesPage).
  let content
  if (loading) {
    content = <Loading message="Loading problems…" />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else if (problems.length === 0 && hasFilter) {
    content = (
      <EmptyState title="No problems match" message="Try other filters, or clear them to see everything.">
        <button type="button" className="btn btn-secondary" onClick={clearFilters}>
          Clear filters
        </button>
      </EmptyState>
    )
  } else if (problems.length === 0) {
    content = (
      <EmptyState
        title="No problems logged yet"
        message="Use the form above to log the first problem you practised."
      />
    )
  } else {
    content = (
      <ul className="problem-list">
        {problems.map((problem) => (
          <ProblemRow key={problem._id} problem={problem} onEdit={onEdit} onDelete={openDeleteDialog} />
        ))}
      </ul>
    )
  }

  return (
    <div>
      <div className="filter-row">
        <div className="filter">
          <label htmlFor="topic-filter">Topic</label>
          <select id="topic-filter" value={topic} onChange={(event) => changeTopic(event.target.value)}>
            <option value="">All topics</option>
            {TOPICS.map((t) => (
              <option key={t} value={t}>
                {formatTopic(t)}
              </option>
            ))}
          </select>
        </div>
        <div className="filter">
          <label htmlFor="level-filter">Level</label>
          <select id="level-filter" value={level} onChange={(event) => changeLevel(event.target.value)}>
            <option value="">All levels</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {formatLevel(l)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {content}

      <ConfirmDialog
        open={problemToDelete !== null}
        title="Delete this problem?"
        message={
          problemToDelete
            ? `"${problemToDelete.title}" will be removed from your log. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete problem"
        busy={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => setProblemToDelete(null)}
      />
    </div>
  )
}

export default ProblemList
