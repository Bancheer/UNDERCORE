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

/**
 * A text for the user. "The request contains invalid data" alone does not help, so the
 * reasons are shown instead of it. A form shows them next to its fields.
 */
export function explainError({ message, details = [] }) {
  return details.length > 0 ? details.map((item) => item.message).join('. ') : message;
}

let handleSessionEnd = () => {};

/** AuthProvider puts its function here, to learn from any request that the session ended. */
export function onSessionEnd(handler) {
  handleSessionEnd = handler;
}

/** { page: 2, search: '' } -> "?page=2". A filter that is not chosen is left out. */
function toQueryString(query = {}) {
  const entries = Object.entries(query).filter(
    ([, value]) => value !== '' && value !== null && value !== undefined,
  );
  return entries.length > 0 ? `?${new URLSearchParams(entries)}` : '';
}

/**
 * Sends a request to the backend and returns the body: { data, meta } or a Blob.
 * Throws an ApiError when the server is unreachable or answers with an error.
 *
 * The session cookie is not mentioned here: the browser adds it by itself to every
 * request to the same address.
 */
async function sendRequest(
  method,
  path,
  {
    query,
    body: requestBody,
    signal,
    isFile = false,
    timeoutMs = REQUEST_TIMEOUT_MS,
  } = {},
) {
  // The request stops when the caller cancels it or when the time runs out.
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  let response;
  let body;

  try {
    response = await fetch(`${API_BASE_PATH}${path}${toQueryString(query)}`, {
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
      return { data: null };
    }
    if (isFile && response.ok) {
      return await response.blob();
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

  return body;
}

/** options: { query, signal } */
export async function apiGet(path, options) {
  return (await sendRequest('GET', path, options)).data;
}

/**
 * One page of a long list: { data, meta }. The address may name a page that no longer
 * exists, for example after its last row was archived. Then the last page is loaded.
 */
export async function apiGetPage(path, query) {
  const { data, meta } = await sendRequest('GET', path, { query });
  const lastPage = Math.max(1, Math.ceil(meta.total / meta.limit));

  return meta.page > lastPage
    ? apiGetPage(path, { ...query, page: lastPage })
    : { data, meta };
}

export function apiGetFile(path, query) {
  return sendRequest('GET', path, { query, isFile: true });
}

/** options: { timeoutMs } for work that takes longer than usual */
export async function apiPost(path, body, options) {
  return (await sendRequest('POST', path, { ...options, body })).data;
}

export async function apiPatch(path, body) {
  return (await sendRequest('PATCH', path, { body })).data;
}

export async function apiDelete(path, query) {
  return (await sendRequest('DELETE', path, { query })).data;
}
