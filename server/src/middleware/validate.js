import { validationError } from '../utils/AppError.js';

function toDetails(location, issue) {
  // A field such as ids[2] has the path ['ids', 2]. Unknown fields have no path of
  // their own, their names are in the message. Then the location itself is named.
  return { field: issue.path.join('.') || location, message: issue.message };
}

/**
 * Checks parts of the request before the controller runs.
 * schemas: { params, query, body }, each one is optional.
 *
 * Controllers read req.valid, not req.query: it holds only known fields, already
 * converted to the right types. All mistakes are reported at once.
 */
export function validate(schemas) {
  return (req, res, next) => {
    const details = [];
    req.valid = {};

    for (const [location, schema] of Object.entries(schemas)) {
      // A request without a body has req.body === undefined
      const result = schema.safeParse(req[location] ?? {});

      if (result.success) {
        req.valid[location] = result.data;
      } else {
        details.push(...result.error.issues.map((issue) => toDetails(location, issue)));
      }
    }

    if (details.length > 0) {
      throw validationError(details);
    }
    next();
  };
}
