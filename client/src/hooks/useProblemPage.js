import { useEffect, useRef, useState } from 'react'
import { getProblems, setProblemStatus } from '../api/problems'
import { PAGE_SIZE } from '../utils/pagination'

// Empty values mean all topics, levels, statuses and problem sets.
const ALL = { topic: '', level: '', status: '', set: '' }

// Load just the visible page. Apply the server's order and filters on the next load.
export default function useProblemPage(refreshKey, onChanged) {
  const [filters, setFilters] = useState(ALL)
  const [result, setResult] = useState({ items: [], page: 1, pages: 1, total: 0 })
  const requestedPage = useRef(1) // which page to ask for next, including after a delete
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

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

    getProblems({ ...filters, page: requestedPage.current, limit: PAGE_SIZE })
      .then((data) => {
        if (!ignore) {
          // The server sends the last page if deleting a row made our page disappear.
          requestedPage.current = data.page
          setResult(data)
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
  }, [filters, refreshKey, reloadCount])

  // The handlers (not the effect) switch Loading on, as on the drives page.
  // A new filter gives a new list, so we go back to its first page.
  function changeFilters(next) {
    setLoading(true)
    setError('')
    requestedPage.current = 1
    setFilters(next)
    setToggleError('')
  }

  function goToPage(newPage) {
    if (newPage === result.page) return
    setToggleError('')
    requestedPage.current = newPage
    retry()
  }

  function retry() {
    setLoading(true)
    setError('')
    setReloadCount((n) => n + 1)
  }

  function removeFromList(id) {
    // Reload to fill the gap with the first row of the next page.
    setReloadCount((n) => n + 1)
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
      // Keep the row in place so the next tick hits the right problem.
      setResult((current) => ({
        ...current,
        items: current.items.map((item) => (item._id === id ? updated : item)),
      }))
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

  return {
    result, loading, error, retry, goToPage,
    filters, changeFilters, clearFilters: () => changeFilters(ALL),
    toggleError, togglingIds, handleToggle, removeFromList,
  }
}
