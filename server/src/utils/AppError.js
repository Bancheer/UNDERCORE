/**
 * An expected error that is safe to show to the client.
 * Every other error is treated as a bug and hidden behind a generic 500 response.
 */
export class AppError extends Error {
  constructor(statusCode, code, message, options) {
    super(message, options);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}
