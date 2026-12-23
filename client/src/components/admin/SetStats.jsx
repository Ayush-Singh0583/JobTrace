// The numbers for one set. They are counts only: nothing here says which user did what.
//   stats  { usersAssigned, averageSolvedPercent, mostSolved: [{ itemId, number, title, solvedBy }], leastSolved }
function ItemList({ heading, rows }) {
  return (
    <div>
      <h4>{heading}</h4>
      <ol className="stats-list">
        {rows.map((row) => (
          <li key={row.itemId}>
            <span>
              {row.number != null && <span className="col-number">{row.number}. </span>}
              {row.title}
            </span>
            <span className="stats-count">
              {row.solvedBy} {row.solvedBy === 1 ? 'user' : 'users'}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function SetStats({ stats, running }) {
  return (
    <section className="dashboard-section" aria-label="Set statistics">
      <h2>Statistics</h2>
      <ul className="practice-tiles">
        <li className="practice-tile">
          <span className="stage-count">{stats.usersAssigned}</span>
          <span className="practice-tile-label">Users assigned</span>
        </li>
        <li className="practice-tile">
          <span className="stage-count">{stats.averageSolvedPercent}%</span>
          <span className="practice-tile-label">Average solved</span>
        </li>
      </ul>
      {stats.usersAssigned === 0 ? (
        <p className="card-note">
          {running ? 'Counts will update when publishing finishes.' : 'Nobody has this set yet. Publish it to give it to every user.'}
        </p>
      ) : (
        <div className="card stats-columns">
          <ItemList heading="Most solved" rows={stats.mostSolved} />
          <ItemList heading="Least solved" rows={stats.leastSolved} />
        </div>
      )}
    </section>
  )
}

export default SetStats
