import { request } from './client'

// The student's profile: { profile, email, isComplete }. profile is null until it has been saved.
export function getProfile() {
  return request('/profile')
}

// data = { fullName, usn, branch, phone, cgpa, tenthPercent, twelfthPercent }. Every field is required.
export function saveProfile(data) {
  return request('/profile', { method: 'PUT', body: data })
}
