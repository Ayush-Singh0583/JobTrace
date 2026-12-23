import { clearAdminToken, clearToken, getAdminToken, getToken } from '../utils/token';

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
export async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const options = { method, headers: { ...headers } };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  // Every call carries the login token (when there is one), so the server knows who is asking.
  // Admin routes (/admin/...) use the admin token, every other route uses the user token.
  const isAdminCall = path.startsWith('/admin');
  const token = isAdminCall ? getAdminToken() : getToken();
  if (token) {
    options.headers.Authorization = `Bearer ${token}`;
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

  // Try to read the body as JSON. isJson tells us whether that worked.
  let data = null;
  let isJson = true;
  try {
    data = await response.json();
  } catch {
    isJson = false;
  }

  // 401 = the token is missing, old or wrong. Forget it and go to the matching login page:
  // /admin/login for an admin call, /login for the rest.
  // Not for the login and register calls themselves: there a 401 just means "wrong password".
  const isLoginCall = ['/auth/login', '/auth/register', '/admin/auth/login'].some((p) => path.startsWith(p));
  // "Who am I?" is asked when the app starts, on every page. There a 401 only clears the old token: the
  // page may be a public one, like "Reset your password". (Private pages go to the login page by
  // themselves, see RequireAuth.)
  const isWhoAmI = path === '/auth/me' || path === '/admin/auth/me';
  if (response.status === 401 && !isLoginCall) {
    const loginPage = isAdminCall ? '/admin/login' : '/login';
    if (isAdminCall) {
      clearAdminToken();
    } else {
      clearToken();
    }
    if (!isWhoAmI && window.location.pathname !== loginPage) {
      window.location.assign(loginPage);
    }
  }

  if (!response.ok) {
    // Our server always sends { error: { message, details } }.
    const message = data?.error?.message || `Something went wrong (error ${response.status}).`;
    throw new ApiError(message, response.status, data?.error?.details || null);
  }

  // The status says "success" but the body is not JSON. That is not our API talking
  // (for example a wrong VITE_API_URL that points at a web page). Do not pass it on as data.
  if (!isJson) {
    throw new ApiError('Unexpected response from the server', response.status);
  }

  return data;
}

// Like request(), but for a FILE (the CSV export): answers the file as a Blob.
// It uses the admin token (the export is an /admin route) and gives the same readable errors.
export async function requestFile(path) {
  const token = getAdminToken();
  let response;
  try {
    response = await fetch(BASE_URL + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError("Can't reach the server. Check that it is running, then try again.", 0);
  }
  if (response.status === 401) {
    clearAdminToken();
    if (window.location.pathname !== '/admin/login') {
      window.location.assign('/admin/login');
    }
  }
  if (!response.ok) {
    let message = `Something went wrong (error ${response.status}).`;
    try {
      message = (await response.json()).error.message || message;
    } catch {
      // not JSON: keep the generic message
    }
    throw new ApiError(message, response.status);
  }
  return response.blob();
}
