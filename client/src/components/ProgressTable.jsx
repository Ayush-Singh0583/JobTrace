import { percentDone } from '../utils/format'

// A table of "how much is done" with one row per item (a difficulty or a topic).
//   rows     [{ key, label, solved, total }, ...]
//   heading  the title of the first column ("Difficulty", "Topic")
//   caption  a description for screen readers
//   showBar  draw a thin progress bar in the "% done" cell
// Remaining = total - solved, so a problem that is attempted or todo counts as remaining.
function ProgressTable({ rows, heading, caption, showBar = false }) {
  return (
    <div className="card table-wrap">
      <table className="stats-table progress-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{heading}</th>
            <th scope="col">Solved</th>
            <th scope="col">Remaining</th>
            <th scope="col">Total</th>
            <th scope="col">% done</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const percent = percentDone(row.solved, row.total)
            return (
              <tr key={row.key} className={row.isTotal ? 'row-total' : undefined}>
                <th scope="row">{row.label}</th>
                <td className={row.solved === 0 ? 'stat-zero' : undefined}>{row.solved}</td>
                <td className={row.total - row.solved === 0 ? 'stat-zero' : undefined}>
                  {row.total - row.solved}
                </td>
                <td className={row.total === 0 ? 'stat-zero' : 'stat-total'}>{row.total}</td>
                <td className="cell-percent">
                  {showBar && (
                    <div
                      className="progress"
                      role="progressbar"
                      aria-label={`${row.label} done`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                    >
                      <div className="progress-fill" style={{ width: `${percent}%` }} />
                    </div>
                  )}
                  <span className={row.total === 0 ? 'stat-zero' : undefined}>{percent}%</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default ProgressTable
