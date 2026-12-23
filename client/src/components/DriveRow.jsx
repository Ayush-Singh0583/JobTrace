import { Link } from 'react-router-dom'
import StageBadge from './StageBadge'
import SourceTag from './SourceTag'
import CapWarning from './CapWarning'
import { formatDate } from '../utils/format'
import { campusStatusMessage } from '../utils/campus'

// One drive in the list. The page gives us the drive and functions to call on a click:
//   onDelete(drive)       Delete was clicked
//   onMarkApplied(drive)  "Mark as applied" was clicked
//   isUpdating            true while that stage change is being saved
function DriveRow({ drive, onDelete, onMarkApplied, isUpdating }) {
  const isCampus = drive.source === 'campus'
  return (
    <li className="drive-row">
      <div className="drive-main">
        <h2 className="drive-company">
          <Link to={`/drives/${drive._id}`}>{drive.company}</Link>
        </h2>
        <p className="drive-role">{drive.role}</p>
        <p className="drive-tags">
          <SourceTag drive={drive} />
          {drive.officeUpdated && <span className="source-tag source-tag-updated">Updated by placement office</span>}
        </p>
        {isCampus && campusStatusMessage(drive.campusStatus) && (
          <p className="drive-status-note">{campusStatusMessage(drive.campusStatus)}</p>
        )}
      </div>

      <StageBadge stage={drive.stage} />

      {/* isAboveCap comes from the server (the virtual field on the model). */}
      {drive.isAboveCap && (
        <div className="drive-cap">
          <CapWarning />
        </div>
      )}

      <ul className="drive-meta">
        <li>Apply by {formatDate(drive.applyDeadline)}</li>
        {/* != null is false for both null and undefined, but true for 0. */}
        <li>{drive.ctcLPA != null ? `${drive.ctcLPA} LPA` : 'CTC not announced'}</li>
        {drive.stipendPerMonth != null && <li>₹{drive.stipendPerMonth} / month stipend</li>}
        {drive.hasCodingTest && <li>Coding test</li>}
      </ul>

      <div className="row-actions">
        {/* Only drives still at "interested" can be marked as applied. */}
        {isCampus && drive.stage === 'interested' && drive.campusStatus === 'published' && (
          <Link to="/campus" className="btn btn-secondary">
            Apply on Campus drives
          </Link>
        )}
        {!isCampus && drive.stage === 'interested' && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onMarkApplied(drive)}
            disabled={isUpdating}
          >
            {isUpdating ? 'Updating…' : 'Mark as applied'}
          </button>
        )}
        {/* aria-label: with many rows, "Edit" alone does not say which drive it is for. */}
        <Link
          to={`/drives/${drive._id}/edit`}
          className="btn btn-secondary"
          aria-label={`${isCampus ? 'Edit notes for' : 'Edit'} ${drive.company}, ${drive.role}`}
        >
          {isCampus ? 'Edit notes' : 'Edit'}
        </Link>
        <button
          type="button"
          className="btn btn-danger-outline"
          onClick={() => onDelete(drive)}
          aria-label={`${isCampus ? 'Untrack' : 'Delete'} ${drive.company}, ${drive.role}`}
        >
          {isCampus ? 'Untrack' : 'Delete'}
        </button>
      </div>
    </li>
  )
}

export default DriveRow
