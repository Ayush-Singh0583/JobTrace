import { request } from './client';

// API calls for the DSA practice log. Same idea as api/drives.js.

// filters is optional: getProblems({ topic: 'graphs', level: 'hard', status: 'todo' }).
// Empty values are left out, so getProblems({ topic: '', level: '' }) asks for everything.
export function getProblems(filters = {}) {
  const params = new URLSearchParams();
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.level) params.set('level', filters.level);
  if (filters.status) params.set('status', filters.status);
  if (filters.set) params.set('set', filters.set); // only problems from this problem set
  if (filters.page) params.set('page', filters.page);
  if (filters.limit) params.set('limit', filters.limit);
  const query = params.toString(); // "topic=graphs&level=hard", already safe to put in a URL
  return request(`/problems${query ? `?${query}` : ''}`);
}

// The problem sets this user has problems from: [{ _id, name }]. Fills the "set" filter.
export function getMyProblemSets() {
  return request('/problems/sets');
}

// { totalSolved, byLevel, byTopic, weakestTopics, all: { total, byLevel, byTopic } }
export function getProblemStats() {
  return request('/problems/stats');
}

export function createProblem(data) {
  return request('/problems', { method: 'POST', body: data });
}

export function updateProblem(id, data) {
  return request(`/problems/${id}`, { method: 'PUT', body: data });
}

// The Done checkbox: status is 'solved' or 'todo'. The server sets or removes the date.
export function setProblemStatus(id, status) {
  return request(`/problems/${id}/status`, { method: 'PATCH', body: { status } });
}

// rows = what sheetToProblems() made from the CSV. Answers { added, skipped, errors: [{ row, message }] }.
export function importProblems(rows) {
  return request('/problems/import', { method: 'POST', body: { rows } });
}

export function deleteProblem(id) {
  return request(`/problems/${id}`, { method: 'DELETE' });
}
