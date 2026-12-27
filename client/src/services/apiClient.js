const API_BASE_PATH = '/api/v1';
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * An error with a stable code, so components do not depend on message texts.
 * details: [{ field, message }], tells which fields of a form are incorrect.
 */
export class ApiError extends Error {
  constructor(code, message, { details = [], ...options } = {}) {
    super(message, options);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

let handleSessionEnd = () => {};

/** AuthProvider puts its function here, to learn from any request that the session ended. */
export function onSessionEnd(handler) {
  handleSessionEnd = handler;
}

/**
 * Sends a request to the backend and returns the "data" part of the response.
 * Throws an ApiError when the server is unreachable or answers with an error.
 *
 * The session cookie is not mentioned here: the browser adds it by itself to every
 * request to the same address.
 */
async function sendRequest(method, path, { body: requestBody, signal } = {}) {
  // The request stops when the caller cancels it or when the time runs out.
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  let response;
  let body;

  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(requestBody && { 'Content-Type': 'application/json' }),
      },
      body: requestBody && JSON.stringify(requestBody),
      signal: requestSignal,
    });
    // 204 means "done, there is nothing to return"
    if (response.status === 204) {
      return null;
    }
    // An error page or an empty answer from a proxy is not JSON.
    body = await response.json();
  } catch (error) {
    // Cancelled by the caller: not a failure, so pass the original error on.
    if (signal?.aborted) {
      throw error;
    }
    throw new ApiError('API_UNREACHABLE', 'The API did not return a valid response', {
      cause: error,
    });
  }

  // fetch() rejects only on network failures. A 404 or 503 must be checked by hand.
  if (!response.ok) {
    if (body.error?.code === 'UNAUTHENTICATED') {
      handleSessionEnd();
    }
    throw new ApiError(
      body.error?.code ?? 'UNKNOWN_ERROR',
      body.error?.message ?? `Request failed with status ${response.status}`,
      { details: body.error?.details },
    );
  }

  return body.data;
}

export function apiGet(path, options) {
  return sendRequest('GET', path, options);
}

export function apiPost(path, body) {
  return sendRequest('POST', path, { body });
}

export function apiPatch(path, body) {
  return sendRequest('PATCH', path, { body });
}
