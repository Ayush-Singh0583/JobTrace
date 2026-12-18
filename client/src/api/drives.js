import { request } from './client';

// One small function per API route. Pages call these and never touch fetch directly.

// stage is optional. getDrives('applied') asks for /drives?stage=applied
export function getDrives(stage) {
  const query = stage ? `?stage=${encodeURIComponent(stage)}` : '';
  return request(`/drives${query}`);
}

// Drives not applied to yet, with a deadline in the next `days` days.
export function getUpcoming(days = 7) {
  return request(`/drives/upcoming?days=${days}`);
}

export function getDrive(id) {
  return request(`/drives/${id}`);
}

export function createDrive(data) {
  return request('/drives', { method: 'POST', body: data });
}

export function updateDrive(id, data) {
  return request(`/drives/${id}`, { method: 'PUT', body: data });
}

// Changes only the stage, e.g. updateStage(id, 'applied').
export function updateStage(id, stage) {
  return request(`/drives/${id}/stage`, { method: 'PATCH', body: { stage } });
}

// What to practise before this drive's test: { weakestTopics: [{ topic, score }], daysToTest }.
export function getDrivePrep(id) {
  return request(`/drives/${id}/prep`);
}

export function deleteDrive(id) {
  return request(`/drives/${id}`, { method: 'DELETE' });
}
