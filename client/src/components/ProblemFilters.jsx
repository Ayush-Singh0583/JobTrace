import { useEffect, useState } from 'react'
import { getMyProblemSets } from '../api/problems'
import { LEVELS, PROBLEM_STATUSES, TOPICS } from '../constants'
import { formatLevel, formatStatus, formatTopic } from '../utils/format'

function ProblemFilters({ filters, onChange, refreshKey }) {
  const [mySets, setMySets] = useState([]) // the problem sets this user has problems from

  // Which problem sets does this user have problems from? That fills the "Set" filter, which only
  // appears when there is at least one. If this call fails the filter is simply not shown: the list
  // itself has its own error handling.
  useEffect(() => {
    let ignore = false
    getMyProblemSets()
      .then((data) => {
        if (!ignore) setMySets(data)
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [refreshKey])

  function handleChange(event) {
    const { name, value } = event.target
    onChange({ ...filters, [name]: value })
  }

  return (
    <div className="filter-row">
      <div className="filter">
        <label htmlFor="topic-filter">Topic</label>
        <select id="topic-filter" name="topic" value={filters.topic} onChange={handleChange}>
          <option value="">All topics</option>
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {formatTopic(t)}
            </option>
          ))}
        </select>
      </div>
      <div className="filter">
        <label htmlFor="level-filter">Level</label>
        <select id="level-filter" name="level" value={filters.level} onChange={handleChange}>
          <option value="">All levels</option>
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {formatLevel(l)}
            </option>
          ))}
        </select>
      </div>
      <div className="filter">
        <label htmlFor="status-filter">Status</label>
        <select id="status-filter" name="status" value={filters.status} onChange={handleChange}>
          <option value="">All statuses</option>
          {PROBLEM_STATUSES.map((s) => (
            <option key={s} value={s}>
              {formatStatus(s)}
            </option>
          ))}
        </select>
      </div>
      {(mySets.length > 0 || filters.set) && (
        <div className="filter">
          <label htmlFor="set-filter">Set</label>
          <select id="set-filter" name="set" value={filters.set} onChange={handleChange}>
            <option value="">All problems</option>
            {filters.set && !mySets.some((set) => set._id === filters.set) && (
              <option value={filters.set}>Selected set</option>
            )}
            {mySets.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

export default ProblemFilters
