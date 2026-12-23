import { request, requestFile } from './client'
import { requestAsHuman } from './auth'

// API calls for the admin panel. They all start with /admin, so client.js sends the ADMIN token.

export function adminLogin({ username, email, password }) {
  return requestAsHuman('/admin/auth/login', { username, email, password })
}

// { admin }
export function getAdminMe() {
  return request('/admin/auth/me')
}

// Totals only: { students, publishedDrives, problemSets, applications }
export function getOverview() {
  return request('/admin/overview')
}

export function listSets() {
  return request('/admin/sets')
}

// data = { name, description, autoAssignNewUsers, items }. Answers { set, errors: [{ row, message }] }.
export function createSet(data) {
  return request('/admin/sets', { method: 'POST', body: data })
}

export function getSet(id) {
  return request(`/admin/sets/${id}`)
}

// data = { name, description, autoAssignNewUsers } (any of them)
export function updateSet(id, data) {
  return request(`/admin/sets/${id}`, { method: 'PUT', body: data })
}

export function deleteSet(id) {
  return request(`/admin/sets/${id}`, { method: 'DELETE' })
}

export function addSetItem(id, item) {
  return request(`/admin/sets/${id}/items`, { method: 'POST', body: item })
}

export function updateSetItem(id, itemId, item) {
  return request(`/admin/sets/${id}/items/${itemId}`, { method: 'PUT', body: item })
}

export function deleteSetItem(id, itemId) {
  return request(`/admin/sets/${id}/items/${itemId}`, { method: 'DELETE' })
}

// Answers { set } straight away. The set carries the progress in publishJob.
export function publishSet(id) {
  return request(`/admin/sets/${id}/publish`, { method: 'POST' })
}

export function unpublishSet(id) {
  return request(`/admin/sets/${id}/unpublish`, { method: 'POST' })
}

// Counts only: { usersAssigned, averageSolvedPercent, mostSolved, leastSolved }
export function getSetStats(id) {
  return request(`/admin/sets/${id}/stats`)
}

// ----- Campus drives (made by the placement office) -----

// archived = true lists the archived drives instead of the normal ones.
export function listCampusDrives(archived = false) {
  return request(`/admin/campus-drives${archived ? '?archived=true' : ''}`)
}

export function createCampusDrive(data) {
  return request('/admin/campus-drives', { method: 'POST', body: data })
}

export function getCampusDrive(id) {
  return request(`/admin/campus-drives/${id}`)
}

export function updateCampusDrive(id, data) {
  return request(`/admin/campus-drives/${id}`, { method: 'PUT', body: data })
}

// Only a draft can be deleted.
export function deleteCampusDrive(id) {
  return request(`/admin/campus-drives/${id}`, { method: 'DELETE' })
}

// action is 'publish', 'close', 'cancel' or 'archive'. Answers the changed drive.
export function changeCampusDriveStatus(id, action) {
  return request(`/admin/campus-drives/${id}/${action}`, { method: 'POST' })
}

// Counts only: { studentsTracking, byStage: { interested, applied, ... }, applications }
export function getCampusDriveStats(id) {
  return request(`/admin/campus-drives/${id}/stats`)
}

// The students who applied through the office: only the profile snapshot they chose to share.
export function getApplicants(id) {
  return request(`/admin/campus-drives/${id}/applicants`)
}

// The applicants as a CSV file (a Blob). The server writes each download to the export log.
export function downloadApplicantsCsv(id) {
  return requestFile(`/admin/campus-drives/${id}/export`)
}

// Who downloaded the applicants of this drive, and when.
export function getExportHistory(id) {
  return request(`/admin/campus-drives/${id}/exports`)
}
