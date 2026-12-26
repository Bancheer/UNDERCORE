import { listCampaigns } from '../../services/campaignService.js';
import { buildCsv, downloadCsv } from '../../utils/csv.js';
import { CAMPAIGN_COLUMNS } from './campaignColumns.jsx';

/** Saves every campaign that matches the filters, not only the visible page. */
export async function exportCampaigns(query) {
  const { data } = await listCampaigns({ ...query, limit: null });

  downloadCsv(
    `undercore-campaigns_${query.from}_${query.to}.csv`,
    buildCsv(CAMPAIGN_COLUMNS, data),
  );
  return data.length;
}
