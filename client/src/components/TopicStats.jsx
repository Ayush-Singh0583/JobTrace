import { TOPICS } from '../constants'
import { formatTopic } from '../utils/format'
import EmptyState from './EmptyState'

// A table of solved problems: one row per topic, with a count for each level.
// It only draws what it is given. The practice overview loads the stats once and passes them in:
//   stats  { totalSolved, byLevel, byTopic } from GET /api/problems/stats
function TopicStats({ stats }) {
  if (stats.totalSolved === 0) {
    return (
      <EmptyState
        title="No solved problems yet"
        message="Log a problem as solved and your counts will show up here."
      />
    )
  }

  return (
    <div className="card table-wrap">
      <table className="stats-table">
        <caption className="visually-hidden">Solved problems per topic and level</caption>
        <thead>
          <tr>
            <th scope="col">Topic</th>
            <th scope="col">Easy</th>
            <th scope="col">Medium</th>
            <th scope="col">Hard</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {TOPICS.map((topic) => {
            const row = stats.byTopic[topic]
            return (
              <tr key={topic}>
                <th scope="row">{formatTopic(topic)}</th>
                <td className={row.easy === 0 ? 'stat-zero' : undefined}>{row.easy}</td>
                <td className={row.medium === 0 ? 'stat-zero' : undefined}>{row.medium}</td>
                <td className={row.hard === 0 ? 'stat-zero' : undefined}>{row.hard}</td>
                <td className={row.total === 0 ? 'stat-zero' : 'stat-total'}>{row.total}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default TopicStats
