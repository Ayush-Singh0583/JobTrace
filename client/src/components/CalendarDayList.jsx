import SourceTag from './SourceTag'
import { Link } from 'react-router-dom'
import { PLACEMENT_CAP_LPA } from '../constants'
import { formatDayLong } from '../utils/format'
import AddToCalendarLink from './AddToCalendarLink'

// The list under the grid: everything that happens on the chosen day.
//   dayKey   "2026-12-20"
//   entries  that day's entries (can be empty)
function CalendarDayList({ dayKey, entries }) {
  return (
    // aria-live="polite": when a day is picked, a screen reader announces the new list
    // (after it finishes what it is saying) instead of staying silent.
    <section className="cal-day-list" aria-labelledby="cal-day-heading" aria-live="polite">
      <h2 id="cal-day-heading">{formatDayLong(dayKey)}</h2>

      {entries.length === 0 ? (
        <p className="card-note">Nothing is due or scheduled on this day.</p>
      ) : (
        <ul className="cal-entries">
          {entries.map(({ id, type, drive }) => (
            <li key={id} className="cal-entry">
              <div className="cal-entry-main">
                <span className={`cal-kind cal-kind-${type}`}>
                  {type === 'test' ? 'Test' : 'Deadline'}
                </span>
                <Link to={`/drives/${drive._id}`} className="cal-entry-company">
                  {drive.company}
                </Link>
                <span className="drive-role"> – {drive.role}</span>
                <SourceTag drive={drive} />
                {drive.isAboveCap && <span className="cal-cap">{PLACEMENT_CAP_LPA} LPA</span>}
              </div>
              <AddToCalendarLink drive={drive} type={type} showContext />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default CalendarDayList
