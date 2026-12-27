import { env } from '../config/env.js';
import { createBinomProvider } from './binomProvider.js';
import { createMockProvider } from './mockProvider.js';

/*
 * Every provider is an object with the same four functions, so the rest of the server
 * does not know which system it talks to:
 *
 * testConnection()                                 throws a ProviderError when it fails
 * getCampaigns()                                   [{ externalId, name, status }]
 * getStatistics({ from, to, signal })              one row per campaign and day:
 *   [{ externalId, date, impressions, clicks, conversions, spend, revenue }]
 * getCampaignStatistics(externalId, { from, to })  the same rows of one campaign
 */
const PROVIDERS = {
  mock: {
    config: env.mockApi,
    create: createMockProvider,
    variables: 'MOCK_API_URL and MOCK_API_KEY',
  },
  binom: {
    config: env.binom,
    create: createBinomProvider,
    variables: 'BINOM_REPORT_URL and BINOM_API_KEY',
  },
};

export const hasStatistics = (code) => Object.hasOwn(PROVIDERS, code);

/** Names of the environment variables that a person has to fill in. */
export const getVariables = (code) => PROVIDERS[code].variables;

/** Returns null when the environment has no address or key for this provider. */
export function getProvider(code) {
  const { config, create } = PROVIDERS[code];
  const isConfigured = Object.values(config).every(Boolean);
  return isConfigured ? create(config) : null;
}
