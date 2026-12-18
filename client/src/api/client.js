// Where the API lives. Comes from client/.env (VITE_API_URL), with a fallback for local work.
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// An error with the extra info our pages need:
// status  = HTTP status (0 means we never got an answer)
// details = field messages from the server, e.g. { company: "Company is required" }
export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

// One function that every API call goes through.
// It either returns the data, or throws an ApiError with a message a person can read.
export async function request(path, { method = 'GET', body } = {}) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(BASE_URL + path, options);
  } catch {
    // fetch only fails like this when there is no answer at all (server stopped, no internet).
    throw new ApiError("Can't reach the server. Check that it is running, then try again.", 0);
  }

  // 204 means success with no body (used by DELETE).
  if (response.status === 204) {
    return null;
  }

  // Try to read the body as JSON. If it is not JSON, data stays null.
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    // Our server always sends { error: { message, details } }.
    const message = data?.error?.message || `Something went wrong (error ${response.status}).`;
    throw new ApiError(message, response.status, data?.error?.details || null);
  }

  return data;
}
