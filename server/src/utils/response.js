/** Sends the common success format: { success, data } plus optional meta. */
export function sendSuccess(res, data, { statusCode = 200, meta } = {}) {
  // JSON.stringify skips undefined fields, so "meta" appears only when it is passed.
  res.status(statusCode).json({ success: true, data, meta });
}
