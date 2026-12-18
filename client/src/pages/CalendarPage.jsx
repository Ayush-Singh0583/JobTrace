import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDrives } from '../api/drives'
import { buildMonthGrid, groupEntriesByDay } from '../utils/calendarGrid'
import { formatMonthTitle, todayInputValue } from '../utils/format'
import CalendarDayList from '../components/CalendarDayList'
import CalendarGrid from '../components/CalendarGrid'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import Loading from '../components/Loading'

// "2026-12-20" -> { year: 2026, month: 11 }  (month 0 to 11, like Date)
function monthOf(dateKey) {
  const [year, month] = dateKey.split('-')
  return { year: Number(year), month: Number(month) - 1 }
}

// A month calendar of every apply deadline and test date.
function CalendarPage() {
  const todayKey = todayInputValue()

  const [drives, setDrives] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [view, setView] = useState(monthOf(todayKey)) // the month on screen
  const [selectedKey, setSelectedKey] = useState(todayKey) // the day whose list is open

  useEffect(() => {
    let ignore = false // stops an older, slower answer from overwriting a newer one

    getDrives()
      .then((data) => {
        if (!ignore) setDrives(data)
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

  // offset is -1 (previous month) or 1 (next). Date.UTC rolls over the year by itself:
  // month 12 becomes January of the next year, month -1 becomes December of the last.
  function changeMonth(offset) {
    const date = new Date(Date.UTC(view.year, view.month + offset, 1))
    setView({ year: date.getUTCFullYear(), month: date.getUTCMonth() })
  }

  function goToToday() {
    setView(monthOf(todayKey))
    setSelectedKey(todayKey)
  }

  if (loading) {
    return <Loading message="Loading calendar…" />
  }
  if (error) {
    return <ErrorMessage message={error} onRetry={retry} />
  }
  if (drives.length === 0) {
    return (
      <EmptyState title="No drives yet" message="Add a drive and its deadline will show up on the calendar.">
        <Link to="/drives/new" className="btn btn-primary">
          Add your first drive
        </Link>
      </EmptyState>
    )
  }

  const weeks = buildMonthGrid(view.year, view.month)
  const entriesByDay = groupEntriesByDay(drives)

  return (
    <section>
      <div className="page-header">
        <h1>Calendar</h1>
      </div>

      <div className="cal-toolbar">
        <h2 className="cal-title" aria-live="polite">
          {formatMonthTitle(view.year, view.month)}
        </h2>
        <button type="button" className="btn btn-secondary" onClick={() => changeMonth(-1)}>
          ← Previous
        </button>
        <button type="button" className="btn btn-secondary" onClick={goToToday}>
          Today
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => changeMonth(1)}>
          Next →
        </button>
      </div>

      <CalendarGrid
        weeks={weeks}
        entriesByDay={entriesByDay}
        todayKey={todayKey}
        selectedKey={selectedKey}
        onSelect={setSelectedKey}
      />

      <p className="cal-legend">
        <span className="cal-kind cal-kind-deadline">Deadline</span>
        <span className="cal-kind cal-kind-test">Test</span>
      </p>

      <CalendarDayList dayKey={selectedKey} entries={entriesByDay[selectedKey] || []} />
    </section>
  )
}

export default CalendarPage
