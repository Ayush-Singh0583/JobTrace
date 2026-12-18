import { formatDate, formatLevel, formatTopic } from '../utils/format'

// One problem as a read-only row: title, date, topic and level tags.
// The practice overview uses it for "Recent problems". The Problems page uses ProblemTable.
function ProblemRow({ problem }) {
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
          {problem.solvedOn && formatDate(problem.solvedOn)}
          {problem.minutesTaken != null && ` · ${problem.minutesTaken} min`}
        </p>
      </div>

      <div className="problem-tags">
        <span className="badge">{formatTopic(problem.topic)}</span>
        <span className={`pill pill-${problem.level}`}>{formatLevel(problem.level)}</span>
        {/* Solved is the normal case, so only the odd one out gets a tag. */}
        {problem.status === 'attempted' && <span className="badge badge-attempted">Attempted</span>}
      </div>
    </li>
  )
}

export default ProblemRow
