import { request } from './client'

// The student's side of campus drives (the placement office's own calls are in admin.js).

// The published drives, newest first. Each has `tracked`: the id of the student's own drive, or null.
export function getCampusDrives() {
  return request('/campus-drives')
}

// Start tracking a campus drive. Answers the student's own drive.
export function trackCampusDrive(id) {
  return request(`/campus-drives/${id}/track`, { method: 'POST' })
}

// "Apply via placement office": the office gets a copy of the student's profile, the drive is tracked
// and moved to Applied. Answers { application, drive }.
export function applyToCampusDrive(id, confirmAboveCap) {
  const body = confirmAboveCap ? { confirmAboveCap: true } : {}
  return request(`/campus-drives/${id}/apply`, { method: 'POST', body })
}

// Take the application back (until the deadline has passed).
export function withdrawFromCampusDrive(id) {
  return request(`/campus-drives/${id}/withdraw`, { method: 'POST' })
}
