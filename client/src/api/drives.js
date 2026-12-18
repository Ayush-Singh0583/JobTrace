import { request } from './client';

// One small function per API route. Pages call these and never touch fetch directly.

// stage is optional. getDrives('applied') asks for /drives?stage=applied
export function getDrives(stage) {
  const query = stage ? `?stage=${encodeURIComponent(stage)}` : '';
  return request(`/drives${query}`);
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

export function deleteDrive(id) {
  return request(`/drives/${id}`, { method: 'DELETE' });
}
