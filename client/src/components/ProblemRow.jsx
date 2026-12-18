import { formatDate, formatLevel, formatTopic } from '../utils/format'

// One problem as a row: title, date, topic and level tags.
// The Edit and Delete buttons only show when the page passes onEdit and onDelete. The practice
// overview passes neither, so it shows the same row as a read-only line.
function ProblemRow({ problem, onEdit, onDelete }) {
  return (
    <li className="problem-row">
      <div className="problem-main">
        <h3 className="problem-title">
          {problem.link ? (
            <a href={problem.link} target="_blank" rel="noopener noreferrer">
              {problem.title}
            </a>
          ) : (
            problem.title
          )}
        </h3>
        <p className="problem-meta">
          {formatDate(problem.solvedOn)}
          {problem.minutesTaken != null && ` · ${problem.minutesTaken} min`}
        </p>
      </div>

      <div className="problem-tags">
        <span className="badge">{formatTopic(problem.topic)}</span>
        <span className={`badge badge-level-${problem.level}`}>{formatLevel(problem.level)}</span>
        {/* Solved is the normal case, so only the odd one out gets a tag. */}
        {problem.status === 'attempted' && <span className="badge badge-attempted">Attempted</span>}
      </div>

      {onEdit && onDelete && (
        <div className="row-actions">
          {/* aria-label: with many rows, "Edit" alone does not say which problem it is for.
              The visible word stays first in the label, so voice control ("click Edit") still works. */}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onEdit(problem)}
            aria-label={`Edit ${problem.title}`}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onDelete(problem)}
            aria-label={`Delete ${problem.title}`}
          >
            Delete
          </button>
        </div>
      )}
    </li>
  )
}

export default ProblemRow
