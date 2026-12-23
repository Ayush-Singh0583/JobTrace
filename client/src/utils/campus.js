// Small helpers for showing campus drives, shared by the student pages and the admin pages.

// Who may apply, in one line. An empty branch list means every branch, no minCgpa means any CGPA.
export function eligibilityText(eligibility) {
  const saved = eligibility?.branches ?? []
  const branches = Array.isArray(saved) ? saved : [saved]
  const minCgpa = eligibility?.minCgpa
  const hasMinCgpa = minCgpa !== undefined && minCgpa !== null
  const who = branches.length > 0 ? `Branches: ${branches.join(', ')}` : 'All branches'
  const limit = Number.isInteger(minCgpa) ? minCgpa.toFixed(1) : minCgpa // 8 -> "8.0", but 7.75 stays 7.75
  const cgpa = hasMinCgpa ? `Minimum CGPA ${limit}` : 'Any CGPA'
  return `${who} · ${cgpa}`
}

// The tag on a drive row: "Campus" or "Off-campus". A drive saved before the source existed is off-campus.
export function sourceLabel(drive) {
  return drive.source === 'campus' ? 'Campus' : 'Off-campus'
}

// What a student should read about a tracked campus drive that is no longer open. '' = nothing to say.
export function campusStatusMessage(status) {
  if (status === 'closed') return 'Closed: the placement office is no longer taking applications.'
  if (status === 'cancelled') return 'Cancelled: this drive was called off.'
  return ''
}

// "draft" -> "Draft"
export function formatCampusStatus(status) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}
