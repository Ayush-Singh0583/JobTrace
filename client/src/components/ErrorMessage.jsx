// A red box with an error message. If onRetry is given, it also shows a "Try again" button.
// role="alert" makes screen readers read it out as soon as it appears.
function ErrorMessage({ message, onRetry }) {
  return (
    <div className="error-box" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export default ErrorMessage
