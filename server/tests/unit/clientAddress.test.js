import { describe, expect, it } from 'vitest';
import { getClientAddress } from '../../src/utils/clientAddress.js';

const requestWith = (value) => ({ ip: '100.64.0.2', get: () => value });

describe('getClientAddress', () => {
  it('takes the address from the header of the proxy', () => {
    expect(getClientAddress(requestWith('203.0.113.7'), 'X-Real-IP')).toBe('203.0.113.7');
    expect(getClientAddress(requestWith('2001:db8::1'), 'X-Real-IP')).toBe('2001:db8::1');
  });

  it('ignores the header when no proxy is configured', () => {
    expect(getClientAddress(requestWith('203.0.113.7'))).toBe('100.64.0.2');
  });

  it.each([undefined, '', 'unknown', '203.0.113.7, 10.0.0.1'])(
    'uses the address of the connection when the header is %s',
    (value) => {
      expect(getClientAddress(requestWith(value), 'X-Real-IP')).toBe('100.64.0.2');
    },
  );
});
