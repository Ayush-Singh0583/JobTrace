import { campusStatusMessage } from '../utils/campus'

// Shown on a tracked campus drive: that the office changed it, and clearly when it is closed or cancelled.
function CampusNotice({ drive }) {
  const statusMessage = campusStatusMessage(drive.campusStatus)
  if (drive.source !== 'campus') return null
  return (
    <>
      {statusMessage && (
        <p className={drive.campusStatus === 'cancelled' ? 'notice notice-bad' : 'notice notice-warn'} role="status">
          {statusMessage}
        </p>
      )}
      {drive.officeUpdated && (
        <p className="notice" role="status">
          Updated by placement office
        </p>
      )}
    </>
  )
}

export default CampusNotice
