/*
 * Components import data functions only from services. In Phase 5 each re-export
 * below becomes a call of the real API, for example:
 *   export function listCampaigns(query) { return apiGet('/campaigns', query); }
 * Components will not have to change.
 */
export {
  archiveCampaigns,
  createCampaign,
  duplicateCampaign,
  getFilterOptions,
  listCampaigns,
  restoreCampaign,
  setCampaignStatus,
  updateCampaign,
} from '../mocks/demoApi.js';
export {
  addNote,
  addStatistics,
  getCampaign,
  getCampaignStatistics,
  listNotes,
  updateStatistics,
} from '../mocks/demoDetailsApi.js';
