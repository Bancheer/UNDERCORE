const API_BASE_PATH = '/api/v1';
const REQUEST_TIMEOUT_MS = 10_000;

/** An error with a stable code, so components do not depend on message texts. */
export class ApiError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'ApiError';
    this.code = code;
  }
}

/**
 * Sends a GET request to the backend and returns the "data" part of the response.
 * Throws an ApiError when the server is unreachable or answers with an error.
 */
export async function apiGet(path, { signal } = {}) {
  // The request stops when the caller cancels it or when the time runs out.
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  let response;
  let body;

  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      headers: { Accept: 'application/json' },
      signal: requestSignal,
    });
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
    throw new ApiError(
      body.error?.code ?? 'UNKNOWN_ERROR',
      body.error?.message ?? `Request failed with status ${response.status}`,
    );
  }

  return body.data;
}
