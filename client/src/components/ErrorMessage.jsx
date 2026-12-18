import { Link } from 'react-router-dom'

// A red box with an error message. role="alert" makes screen readers read it out at once.
// Optional extras (use one of them):
//   onRetry  shows a "Try again" button, for errors that may go away (server was down)
//   backTo   shows a "Back to drives" link to that path, for errors that will not go away
//            (the drive does not exist, so trying again is pointless)
function ErrorMessage({ message, onRetry, backTo }) {
  return (
    <div className="error-box" role="alert">
      <p>{message}</p>
      {backTo && (
        <Link to={backTo} className="btn btn-secondary">
          Back to drives
        </Link>
      )}
      {!backTo && onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export default ErrorMessage
