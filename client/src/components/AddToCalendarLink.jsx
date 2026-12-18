import { buildDriveEventUrl } from '../utils/calendar'

// A link (styled as a button) that opens Google Calendar's "add event" page in a new tab,
// with one of the drive's dates filled in. It is a plain link: no sign-in, no API.
//   drive  the drive
//   type   'deadline' or 'test'
//   label  the visible text
//   showContext  when a page has many of these in a row, add which drive and date it is for.
//                The extra words are hidden on screen but read out by a screen reader.
function AddToCalendarLink({ drive, type, label = 'Add to Google Calendar', showContext = false }) {
  return (
    <a
      href={buildDriveEventUrl(drive, type)}
      target="_blank"
      rel="noopener noreferrer" // the new page cannot reach back into this one
      className="btn btn-secondary"
    >
      {label}
      {showContext && (
        <span className="visually-hidden">
          {' '}
          ({type === 'test' ? 'test' : 'deadline'} of {drive.company})
        </span>
      )}
    </a>
  )
}

export default AddToCalendarLink
