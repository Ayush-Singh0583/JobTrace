import { STAGES } from '../../constants'
import { formatStage } from '../../utils/format'

function CampusDriveStats({ stats }) {
  return (
    <section className="dashboard-section">
      <h2>Statistics</h2>
      <ul className="practice-tiles">
        <li className="practice-tile">
          <span className="stage-count">{stats.studentsTracking}</span>
          <span className="practice-tile-label">Students tracking</span>
        </li>
        <li className="practice-tile">
          <span className="stage-count">{stats.applications}</span>
          <span className="practice-tile-label">Applications</span>
        </li>
        {STAGES.map((stage) => (
          <li className="practice-tile" key={stage}>
            <span className="stage-count">{stats.byStage[stage]}</span>
            <span className="practice-tile-label">{formatStage(stage)}</span>
          </li>
        ))}
      </ul>
      <p className="card-note">Counts only. You never see which student is at which stage.</p>
    </section>
  )
}

export default CampusDriveStats
