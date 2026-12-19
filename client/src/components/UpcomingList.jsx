import { Link } from 'react-router-dom'
import CapWarning from './CapWarning'
import SourceTag from './SourceTag'
import EmptyState from './EmptyState'
import { daysUntil, formatDate, formatDaysLeft } from '../utils/format'

// The "deadlines coming up" list on the dashboard.
// The page does the loading and error handling; this component only shows the drives
// it is given, or an empty state when there are none.
function UpcomingList({ drives, days }) {
  if (drives.length === 0) {
    return (
      <EmptyState
        title="Nothing due soon"
        message={`No drive you have not applied to is due in the next ${days} days.`}
      />
    )
  }

  return (
    <ul className="upcoming-list">
      {drives.map((drive) => (
        <li key={drive._id} className="upcoming-item">
          <div>
            <Link to={`/drives/${drive._id}`} className="upcoming-company">
              {drive.company}
            </Link>
            <span className="drive-role"> – {drive.role}</span>
            <SourceTag drive={drive} />
          </div>
          <p className="upcoming-when">
            {formatDate(drive.applyDeadline)} · {formatDaysLeft(daysUntil(drive.applyDeadline))}
          </p>
          {drive.isAboveCap && <CapWarning />}
        </li>
      ))}
    </ul>
  )
}

export default UpcomingList
