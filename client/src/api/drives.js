import { request } from './client';

// One small function per API route. Pages call these and never touch fetch directly.

// Both filters are optional. getDrives('applied', 'campus') asks for /drives?stage=applied&source=campus
export function getDrives(stage, source) {
  const params = new URLSearchParams();
  if (stage) params.set('stage', stage);
  if (source) params.set('source', source);
  const query = params.toString();
  return request(`/drives${query ? `?${query}` : ''}`);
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
export function updateStage(id, stage, confirmAboveCap = false) {
  const body = { stage };
  if (confirmAboveCap) body.confirmAboveCap = true;
  return request(`/drives/${id}/stage`, { method: 'PATCH', body });
}

// What to practise before this drive's test: { weakestTopics: [{ topic, score }], daysToTest }.
export function getDrivePrep(id) {
  return request(`/drives/${id}/prep`);
}

export function deleteDrive(id) {
  return request(`/drives/${id}`, { method: 'DELETE' });
}
