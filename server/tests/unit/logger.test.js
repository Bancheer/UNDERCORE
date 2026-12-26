import { describe, expect, it } from 'vitest';
import { redact } from '../../src/utils/logger.js';

describe('redact', () => {
  it('hides sensitive fields at any depth', () => {
    const details = {
      email: 'buyer@example.com',
      password: 'one',
      nested: [{ botToken: 'two', apiKey: 'three', name: 'Binom' }],
    };

    expect(redact(details)).toEqual({
      email: 'buyer@example.com',
      password: '[REDACTED]',
      nested: [{ botToken: '[REDACTED]', apiKey: '[REDACTED]', name: 'Binom' }],
    });
  });

  it('keeps the message and the code of an error', () => {
    const error = Object.assign(new Error('refused'), { code: 'ECONNREFUSED' });

    expect(redact({ error }).error).toMatchObject({
      message: 'refused',
      code: 'ECONNREFUSED',
    });
  });
});
