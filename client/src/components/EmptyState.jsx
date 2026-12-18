// Shown when there is nothing to list. "children" is where a page puts its button or link.
function EmptyState({ title, message, children }) {
  return (
    <div className="empty-state">
      <h2>{title}</h2>
      <p>{message}</p>
      {children}
    </div>
  )
}

export default EmptyState
