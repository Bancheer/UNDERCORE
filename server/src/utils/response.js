/** Sends the common success format: { success, data } plus optional meta. */
export function sendSuccess(res, data, { statusCode = 200, meta } = {}) {
  // JSON.stringify skips undefined fields, so "meta" appears only when it is passed.
  res.status(statusCode).json({ success: true, data, meta });
}

/** Sends a file that the browser saves instead of showing. */
export function sendCsv(res, fileName, csv) {
  res
    .set('Content-Type', 'text/csv; charset=utf-8')
    .set('Content-Disposition', `attachment; filename="${fileName}"`)
    // The BOM character tells Excel that the file is UTF-8
    .send(`\uFEFF${csv}`);
}
