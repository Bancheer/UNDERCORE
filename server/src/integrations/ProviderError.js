import { AppError } from '../utils/AppError.js';

/**
 * The other system failed, not ours. 502 Bad Gateway means exactly this.
 * The message is shown to people and stored in the history, so it never contains an
 * address: the key of Binom is a part of its address.
 */
export class ProviderError extends AppError {
  constructor(code, message, options) {
    super(502, code, message, options);
    this.name = 'ProviderError';
  }
}
