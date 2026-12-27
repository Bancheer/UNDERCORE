import { isIP } from 'node:net';
import { env } from '../config/env.js';

/**
 * The address of the visitor. The login limit counts wrong passwords by it.
 *
 * Behind the proxy of a hosting every connection comes from the proxy. The proxy writes the
 * real address into a header, and CLIENT_IP_HEADER names it. A visitor could write such a
 * header too, so it is used only when the setting says that a proxy replaces it.
 */
export function getClientAddress(req, headerName = env.clientIpHeader) {
  const address = headerName && req.get(headerName);
  return isIP(address ?? '') ? address : req.ip;
}
