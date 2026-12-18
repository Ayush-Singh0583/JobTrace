import { Link } from 'react-router-dom'
import { PLACEMENT_CAP_LPA } from '../constants'
import { formatDayLong } from '../utils/format'

const WEEKDAYS = [
  ['Mon', 'Monday'],
  ['Tue', 'Tuesday'],
  ['Wed', 'Wednesday'],
  ['Thu', 'Thursday'],
  ['Fri', 'Friday'],
  ['Sat', 'Saturday'],
  ['Sun', 'Sunday'],
]

// One small coloured label inside a day box. Clicking it opens that drive.
function Chip({ entry }) {
  const { type, drive } = entry
  const word = type === 'test' ? 'Test' : 'Deadline'
  return (
    <li>
      <Link
        to={`/drives/${drive._id}`}
        className={`cal-chip cal-chip-${type}`}
        title={`${word}: ${drive.company} (${drive.role})`}
      >
        <span className="cal-chip-text">
          {word}: {drive.company}
        </span>
        {drive.isAboveCap && <span className="cal-cap">{PLACEMENT_CAP_LPA} LPA</span>}
      </Link>
    </li>
  )
}

// The month table. It only draws what it is given; the page owns all the state.
//   weeks         from buildMonthGrid
//   entriesByDay  from groupEntriesByDay
//   todayKey      "2026-12-20", gets the highlight
//   selectedKey   the day whose list is open under the grid
//   onSelect      called with a day's key when it is clicked
function CalendarGrid({ weeks, entriesByDay, todayKey, selectedKey, onSelect }) {
  return (
    <div className="cal-wrap">
      <table className="cal-table">
        <thead>
          <tr>
            {WEEKDAYS.map(([short, full]) => (
              <th key={short} scope="col" abbr={full}>
                {short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].key}>
              {week.map((day) => {
                const entries = entriesByDay[day.key] || []
                const classes = ['cal-day']
                if (!day.inMonth) classes.push('cal-day-outside')
                if (day.key === todayKey) classes.push('cal-day-today')
                if (day.key === selectedKey) classes.push('cal-day-selected')

                const countText = entries.length === 1 ? '1 entry' : `${entries.length} entries`
                return (
                  <td key={day.key} className={classes.join(' ')}>
                    {/* A real button, so the keyboard works. Its ::after stretches over the whole
                        box (see the CSS), so clicking anywhere in the box selects the day. */}
                    <button
                      type="button"
                      className="cal-day-button"
                      onClick={() => onSelect(day.key)}
                      aria-pressed={day.key === selectedKey}
                      aria-current={day.key === todayKey ? 'date' : undefined}
                      aria-label={`${formatDayLong(day.key)}${entries.length > 0 ? `, ${countText}` : ''}`}
                    >
                      <span className="cal-day-number">{day.day}</span>
                    </button>

                    {/* Wide screens show chips. Narrow screens show this count instead (CSS). */}
                    {entries.length > 0 && (
                      <span className="cal-count" aria-hidden="true">
                        <span className="cal-dot" /> {entries.length}
                      </span>
                    )}
                    {entries.length > 0 && (
                      <ul className="cal-chips">
                        {entries.map((entry) => (
                          <Chip key={entry.id} entry={entry} />
                        ))}
                      </ul>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default CalendarGrid
