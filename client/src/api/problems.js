import { request } from './client';

// API calls for the DSA practice log. Same idea as api/drives.js.

// filters is optional: getProblems({ topic: 'graphs', level: 'hard' }).
// Empty values are left out, so getProblems({ topic: '', level: '' }) asks for everything.
export function getProblems(filters = {}) {
  const params = new URLSearchParams();
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.level) params.set('level', filters.level);
  const query = params.toString(); // "topic=graphs&level=hard", already safe to put in a URL
  return request(`/problems${query ? `?${query}` : ''}`);
}

// { totalSolved, byLevel, byTopic, weakestTopics }
export function getProblemStats() {
  return request('/problems/stats');
}

export function createProblem(data) {
  return request('/problems', { method: 'POST', body: data });
}

export function updateProblem(id, data) {
  return request(`/problems/${id}`, { method: 'PUT', body: data });
}

export function deleteProblem(id) {
  return request(`/problems/${id}`, { method: 'DELETE' });
}
