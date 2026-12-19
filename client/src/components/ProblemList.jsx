import { useEffect, useRef, useState } from 'react'
import { deleteProblem, getMyProblemSets, getProblems, setProblemStatus } from '../api/problems'
import { LEVELS, PROBLEM_STATUSES, TOPICS } from '../constants'
import { formatLevel, formatStatus, formatTopic } from '../utils/format'
import { PAGE_SIZE, countPages } from '../utils/pagination'
import ConfirmDialog from './ConfirmDialog'
import EmptyState from './EmptyState'
import ErrorMessage from './ErrorMessage'
import Loading from './Loading'
import Pagination from './Pagination'
import ProblemTable from './ProblemTable'

// The table of problems with its three filters, the Done checkboxes and the delete confirm.
//   refreshKey  the page changes this number after an add or edit, so the list loads again
//   onEdit      called with the problem when Edit is clicked
//   onChanged   called with the problem's id after a delete, so the page can stop editing it
function ProblemList({ refreshKey, onEdit, onChanged }) {
  const [topic, setTopic] = useState('') // '' means "all topics"
  const [level, setLevel] = useState('') // '' means "all levels"
  const [status, setStatus] = useState('') // '' means "all statuses"
  const [setFilter, setSetFilter] = useState('') // id of a problem set, '' means "all problems"
  const [mySets, setMySets] = useState([]) // the problem sets this user has problems from
  const [page, setPage] = useState(1) // which page of the table is shown (1 is the first)
  const topRef = useRef(null) // the top of this list, to scroll back to when the page changes
  const [problems, setProblems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [problemToDelete, setProblemToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Ticking a Done checkbox. The ref lists the ids being saved right now: it changes instantly
  // (state does not), so a double click cannot send two requests for the same problem.
  // The state copy is what the table reads, to disable that checkbox while it waits.
  const togglingRef = useRef(new Set())
  const [togglingIds, setTogglingIds] = useState([])
  const [toggleError, setToggleError] = useState('')

  // Load again when a filter changes, when the page says something changed, or on "Try again".
  // A change from the page (refreshKey) does not show the Loading text: the list just updates.
  useEffect(() => {
    let ignore = false // stops an older, slower answer from overwriting a newer one

    getProblems({ topic, level, status, set: setFilter })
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
  }, [topic, level, status, setFilter, refreshKey, reloadCount])

  // Which problem sets does this user have problems from? That fills the "Set" filter, which only
  // appears when there is at least one. If this call fails the filter is simply not shown: the list
  // itself has its own error handling above.
  useEffect(() => {
    let ignore = false
    getMyProblemSets()
      .then((data) => {
        if (!ignore) setMySets(data)
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [refreshKey, reloadCount])

  // The handlers (not the effect) switch Loading on, as on the drives page.
  // A new filter gives a new list, so we go back to its first page.
  function changeTopic(newTopic) {
    setLoading(true)
    setError('')
    setPage(1)
    setTopic(newTopic)
  }

  function changeLevel(newLevel) {
    setLoading(true)
    setError('')
    setPage(1)
    setLevel(newLevel)
  }

  function changeStatus(newStatus) {
    setLoading(true)
    setError('')
    setPage(1)
    setStatus(newStatus)
  }

  function changeSetFilter(newSet) {
    setLoading(true)
    setError('')
    setPage(1)
    setSetFilter(newSet)
  }

  function clearFilters() {
    setLoading(true)
    setError('')
    setTopic('')
    setLevel('')
    setStatus('')
    setSetFilter('')
    setPage(1)
  }

  // A page button was clicked. Scrolling back to the top of the list means the new page starts
  // at its first row, not halfway down the screen.
  function goToPage(newPage) {
    setPage(newPage)
    topRef.current?.scrollIntoView()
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

  // The Done checkbox was clicked. done = true: solved (the server sets today as the date);
  // done = false: back to todo (the server removes the date).
  async function handleToggle(problem, done) {
    const id = problem._id
    if (togglingRef.current.has(id)) return // already saving this one
    togglingRef.current.add(id)
    setTogglingIds([...togglingRef.current])
    setToggleError('')

    try {
      const updated = await setProblemStatus(id, done ? 'solved' : 'todo')
      setProblems((list) => list.map((item) => (item._id === id ? updated : item)))
    } catch (err) {
      if (err.status === 404) {
        removeFromList(id) // deleted somewhere else: it is gone
      } else {
        setToggleError(err.message)
      }
    } finally {
      togglingRef.current.delete(id)
      setTogglingIds([...togglingRef.current])
    }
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

  const hasFilter = topic !== '' || level !== '' || status !== '' || setFilter !== ''

  // The table shows one page at a time. After a delete the list can get shorter than the page
  // we were on, so the page is never allowed past the last one.
  const totalPages = countPages(problems.length)
  const currentPage = Math.min(page, totalPages)
  const firstShown = (currentPage - 1) * PAGE_SIZE
  const problemsOnPage = problems.slice(firstShown, firstShown + PAGE_SIZE)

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
      <>
        <ProblemTable
          problems={problemsOnPage}
          busyIds={togglingIds}
          onToggle={handleToggle}
          onEdit={onEdit}
          onDelete={openDeleteDialog}
        />
        {totalPages > 1 && (
          <p className="page-info" role="status">
            Showing {firstShown + 1} to {firstShown + problemsOnPage.length} of {problems.length}
          </p>
        )}
        <Pagination page={currentPage} totalPages={totalPages} onChange={goToPage} />
      </>
    )
  }

  return (
    <div ref={topRef}>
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
        <div className="filter">
          <label htmlFor="status-filter">Status</label>
          <select id="status-filter" value={status} onChange={(event) => changeStatus(event.target.value)}>
            <option value="">All statuses</option>
            {PROBLEM_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatStatus(s)}
              </option>
            ))}
          </select>
        </div>
        {mySets.length > 0 && (
          <div className="filter">
            <label htmlFor="set-filter">Set</label>
            <select id="set-filter" value={setFilter} onChange={(event) => changeSetFilter(event.target.value)}>
              <option value="">All problems</option>
              {mySets.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {toggleError && <ErrorMessage message={toggleError} />}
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
