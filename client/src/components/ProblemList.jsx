import { useRef, useState } from 'react'
import { deleteProblem } from '../api/problems'
import useProblemPage from '../hooks/useProblemPage'
import { PAGE_SIZE } from '../utils/pagination'
import ProblemFilters from './ProblemFilters'
import ConfirmDialog from './ConfirmDialog'
import EmptyState from './EmptyState'
import ErrorMessage from './ErrorMessage'
import Loading from './Loading'
import Pagination from './Pagination'
import ProblemTable from './ProblemTable'

// The table of problems with its filters, the Done checkboxes and the delete confirm.
//   refreshKey  the page changes this number after an add or edit, so the list loads again
//   onEdit      called with the problem when Edit is clicked
//   onChanged   called with the problem's id after a delete, so the page can stop editing it
function ProblemList({ refreshKey, onEdit, onChanged }) {
  const {
    result, loading, error, retry, goToPage,
    filters, changeFilters, clearFilters,
    toggleError, togglingIds, handleToggle, removeFromList,
  } = useProblemPage(refreshKey, onChanged)
  const topRef = useRef(null) // the top of this list, to scroll back to when the page changes
  const [problemToDelete, setProblemToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // A page button was clicked. Scrolling back to the top of the list means the new page starts
  // at its first row, not halfway down the screen.
  function changePage(page) {
    goToPage(page)
    topRef.current?.scrollIntoView()
  }

  function openDeleteDialog(problem) {
    setDeleteError('')
    setProblemToDelete(problem)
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

  const hasFilter = Object.values(filters).some(Boolean)
  const { items, total, page, pages } = result
  const firstShown = (page - 1) * PAGE_SIZE

  // Loading, then error, then empty, then the list (same order as DrivesPage).
  let content
  if (loading) {
    content = <Loading message="Loading problems…" />
  } else if (error) {
    content = <ErrorMessage message={error} onRetry={retry} />
  } else if (total === 0 && hasFilter) {
    content = (
      <EmptyState title="No problems match" message="Try other filters, or clear them to see everything.">
        <button type="button" className="btn btn-secondary" onClick={clearFilters}>
          Clear filters
        </button>
      </EmptyState>
    )
  } else if (total === 0) {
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
          problems={items}
          busyIds={togglingIds}
          onToggle={handleToggle}
          onEdit={onEdit}
          onDelete={openDeleteDialog}
        />
        {pages > 1 && (
          <p className="page-info" role="status">
            Showing {firstShown + 1} to {firstShown + items.length} of {total}
          </p>
        )}
        <Pagination page={page} totalPages={pages} onChange={changePage} />
      </>
    )
  }

  return (
    <div ref={topRef}>
      <ProblemFilters filters={filters} onChange={changeFilters} refreshKey={refreshKey} />
      {toggleError && <ErrorMessage message={toggleError} />}
      {content}

      <ConfirmDialog
        danger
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
