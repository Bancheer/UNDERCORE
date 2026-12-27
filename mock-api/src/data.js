// The only file of the main server that this service uses. It has no dependencies and
// never touches the database: it calculates numbers from a campaign id and a day. Because
// the seed uses it too, the "advertising network" and the demo database tell one story.
import { createDemoData } from '../../server/database/seeds/demoData.js';

const toExternalId = (id) => `mock-${id}`;

/** The numbers of today grow with every minute, like in a real network. */
export function getCampaigns(now = new Date()) {
  const { campaigns, trafficSources } = createDemoData(now);
  const sourceNames = new Map(trafficSources.map(({ id, name }) => [id, name]));

  return campaigns.map((campaign) => ({
    id: toExternalId(campaign.id),
    name: campaign.name,
    status: campaign.status,
    source: sourceNames.get(campaign.traffic_source_id),
    country: campaign.country_code,
    daily_budget: campaign.daily_budget,
    currency: 'USD',
    created_at: campaign.created_at,
  }));
}

export function getStatistics({ from, to, campaignId }, now = new Date()) {
  return createDemoData(now)
    .statistics.map((row) => ({
      campaign_id: toExternalId(row.campaign_id),
      date: row.date,
      impressions: row.impressions,
      clicks: row.clicks,
      conversions: row.conversions,
      spend: row.spend,
      revenue: row.revenue,
    }))
    .filter(
      (row) =>
        row.date >= from &&
        row.date <= to &&
        (campaignId === undefined || row.campaign_id === campaignId),
    );
}
