import { formatLevel, formatStatus, formatTopic } from '../utils/format'

// The problem log as a table, like a study sheet. It only draws what it is given:
//   problems    the rows to show
//   busyIds     ids whose Done checkbox is waiting for the server (the box is disabled meanwhile)
//   onToggle    called with (problem, done) when a Done checkbox is clicked
//   onEdit      called with the problem when Edit is clicked
//   onDelete    called with the problem when Delete is clicked
// On a phone the Companies and Remarks columns are hidden by the CSS (they are the widest).
function ProblemTable({ problems, busyIds, onToggle, onEdit, onDelete }) {
  return (
    <div className="card table-wrap">
      <table className="problem-table">
        <caption className="visually-hidden">Problems</caption>
        <thead>
          <tr>
            <th scope="col">Done</th>
            <th scope="col">#</th>
            <th scope="col">Topic</th>
            <th scope="col">Question</th>
            <th scope="col">Difficulty</th>
            <th scope="col" className="col-companies">
              Companies
            </th>
            <th scope="col" className="col-remarks">
              Remarks
            </th>
            <th scope="col">
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {problems.map((problem) => (
            <tr key={problem._id}>
              <td>
                {/* A real checkbox. The label says which problem it is for. */}
                <input
                  type="checkbox"
                  checked={problem.status === 'solved'}
                  disabled={busyIds.includes(problem._id)}
                  onChange={(event) => onToggle(problem, event.target.checked)}
                  aria-label={`Done: ${problem.title}`}
                />
              </td>
              <td className="col-number">{problem.number ?? ''}</td>
              <td>{formatTopic(problem.topic)}</td>
              <td className="col-question">
                {problem.link ? (
                  <a href={problem.link} target="_blank" rel="noopener noreferrer">
                    {problem.title}
                  </a>
                ) : (
                  problem.title
                )}
                {/* A problem that came from a published problem set says so. If the set was deleted,
                    setId is null and there is no tag. */}
                {problem.source?.setId?.name && (
                  <span className="set-tag">From: {problem.source.setId.name}</span>
                )}
                {/* Solved and todo are shown by the checkbox. Only "attempted" needs a tag. */}
                {problem.status === 'attempted' && (
                  <span className="badge badge-attempted">{formatStatus(problem.status)}</span>
                )}
              </td>
              <td>
                <span className={`pill pill-${problem.level}`}>{formatLevel(problem.level)}</span>
              </td>
              {/* Long text is cut after two lines; the full text shows when you hover over it. */}
              <td className="col-companies">
                <div className="cell-clamp" title={problem.companies}>
                  {problem.companies}
                </div>
              </td>
              <td className="col-remarks">
                <div className="cell-clamp" title={problem.notes}>
                  {problem.notes}
                </div>
              </td>
              <td>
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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default ProblemTable
