import { Link } from 'react-router-dom'
import StageBadge from './StageBadge'
import { formatDate } from '../utils/format'

// One drive in the list. The page gives us the drive and a function to call when Delete is clicked.
function DriveRow({ drive, onDelete }) {
  return (
    <li className="drive-row">
      <div className="drive-main">
        <h2 className="drive-company">{drive.company}</h2>
        <p className="drive-role">{drive.role}</p>
      </div>

      <StageBadge stage={drive.stage} />

      <ul className="drive-meta">
        <li>Apply by {formatDate(drive.applyDeadline)}</li>
        {/* != null is false for both null and undefined, but true for 0. */}
        <li>{drive.ctcLPA != null ? `${drive.ctcLPA} LPA` : 'CTC not announced'}</li>
        {drive.stipendPerMonth != null && <li>₹{drive.stipendPerMonth} / month stipend</li>}
        {drive.hasCodingTest && <li>Coding test</li>}
      </ul>

      <div className="row-actions">
        <Link to={`/drives/${drive._id}/edit`} className="btn btn-secondary">
          Edit
        </Link>
        <button type="button" className="btn btn-danger-outline" onClick={() => onDelete(drive)}>
          Delete
        </button>
      </div>
    </li>
  )
}

export default DriveRow
