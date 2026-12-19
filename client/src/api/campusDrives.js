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
