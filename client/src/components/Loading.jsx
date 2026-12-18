// Shown while we wait for the server. role="status" lets screen readers announce it.
function Loading({ message = 'Loading…' }) {
  return (
    <p className="loading" role="status">
      {message}
    </p>
  )
}

export default Loading
