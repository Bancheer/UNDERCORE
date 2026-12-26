import { addDays, HISTORY_DAYS, listDays } from '../utils/dates.js';

/*
 * Synthetic data. The numbers look random but depend only on the campaign and the
 * day, so the same day always shows the same statistics.
 */

export const DEMO_USERS = [
  { id: 1, fullName: 'Alex Morgan', email: 'demo@undercore.example', role: 'admin' },
  { id: 2, fullName: 'Nina Kovac', email: 'nina@undercore.example', role: 'media_buyer' },
  { id: 3, fullName: 'Tom Becker', email: 'tom@undercore.example', role: 'media_buyer' },
  { id: 4, fullName: 'Sara Lind', email: 'sara@undercore.example', role: 'media_buyer' },
  { id: 5, fullName: 'Leo Marin', email: 'leo@undercore.example', role: 'media_buyer' },
  { id: 6, fullName: 'Ida Novak', email: 'ida@undercore.example', role: 'media_buyer' },
];

/** cpcCents: usual click price. ctr and cvr: usual click and conversion rates. */
export const DEMO_SOURCES = [
  { id: 1, name: 'Facebook Ads', cpcCents: 92, ctr: 0.016, cvr: 0.034 },
  { id: 2, name: 'TikTok Ads', cpcCents: 48, ctr: 0.011, cvr: 0.017 },
  { id: 3, name: 'Google Ads', cpcCents: 164, ctr: 0.042, cvr: 0.052 },
  { id: 4, name: 'Instagram', cpcCents: 78, ctr: 0.012, cvr: 0.026 },
  { id: 5, name: 'YouTube', cpcCents: 61, ctr: 0.008, cvr: 0.019 },
  { id: 6, name: 'Other', cpcCents: 35, ctr: 0.006, cvr: 0.012 },
];

const OFFERS = [
  ['Skincare Set', 'Beauty'],
  ['Standing Desk', 'E-commerce'],
  ['Language Course', 'Education'],
  ['Budget Planner', 'Finance'],
  ['Home Workout App', 'Fitness'],
  ['Solar Quote', 'Home services'],
  ['Invoice Software', 'Software'],
  ['City Breaks', 'Travel'],
  ['Hair Care Kit', 'Beauty'],
  ['Coffee Subscription', 'E-commerce'],
  ['Coding Bootcamp', 'Education'],
  ['Password Manager', 'Software'],
];
const ANGLES = ['Broad', 'Lookalike', 'Retargeting', 'UGC Video', 'Search Intent'];
const COUNTRY_CODES = ['US', 'DE', 'GB', 'FR', 'CA', 'US', 'IT', 'PL', 'ES', 'AU', 'BR'];
const CAMPAIGN_COUNT = 50;
const FIRST_CAMPAIGN_ID = 433;

/** A small generator (mulberry32): the same text always gives the same numbers. */
function createRandom(text) {
  let state = 0;
  for (const character of text) {
    state = (Math.imul(state, 31) + character.charCodeAt(0)) | 0;
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random, min, max) {
  return min + random() * (max - min);
}

function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

function getStatus(index) {
  if (index % 12 === 7) return 'draft';
  if (index % 9 === 4) return 'archived';
  if (index % 5 === 3) return 'paused';
  return 'active';
}

function createCampaign(index, today) {
  const id = FIRST_CAMPAIGN_ID + index;
  const random = createRandom(`campaign:${id}`);
  const status = getStatus(index);
  const [offer, vertical] = OFFERS[index % OFFERS.length];
  const countryCode = pick(random, COUNTRY_CODES);
  const source = pick(random, DEMO_SOURCES);

  // Newer campaigns have bigger ids and later creation dates.
  const age = status === 'draft' ? 3 + (index % 9) : 175 - index * 3;

  return {
    id,
    name: `${offer} / ${countryCode} / ${pick(random, ANGLES)}`,
    status,
    trafficSourceId: source.id,
    assignedUserId: 2 + (index % 5),
    countryCode,
    vertical,
    dailyBudgetCents: Math.round(between(random, 6, 60)) * 1000,
    createdAt: addDays(today, -age),
  };
}

function createDailyRow(campaign, date, profile, dayShare) {
  const random = createRandom(`${campaign.id}:${date}`);
  const source = DEMO_SOURCES.find((item) => item.id === campaign.trafficSourceId);
  const weekday = new Date(date).getUTCDay();
  const weekendFactor = weekday === 0 || weekday === 6 ? 0.84 : 1;

  const targetSpend =
    campaign.dailyBudgetCents * between(random, 0.76, 1.06) * weekendFactor * dayShare;
  const clicks = Math.round(
    targetSpend / (source.cpcCents * between(random, 0.88, 1.14)),
  );
  const conversions = Math.round(
    clicks * source.cvr * profile.quality * between(random, 0.72, 1.28),
  );

  return {
    campaignId: campaign.id,
    date,
    impressions: Math.round(clicks / (source.ctr * between(random, 0.85, 1.15))),
    clicks,
    conversions,
    spendCents: Math.round(targetSpend),
    revenueCents: conversions * profile.payoutCents,
  };
}

/** Share of the UTC day that has passed, so today never looks like a full day. */
function getDayShare(now) {
  return (now.getTime() % 86_400_000) / 86_400_000;
}

function createStatistics(campaign, now, today) {
  if (campaign.status === 'draft') {
    return [];
  }

  const random = createRandom(`profile:${campaign.id}`);
  const source = DEMO_SOURCES.find((item) => item.id === campaign.trafficSourceId);
  const quality = between(random, 0.8, 1.25);
  const targetRoi = between(random, -0.38, 0.72);
  const expectedCpa = source.cpcCents / (source.cvr * quality);
  const profile = {
    quality,
    payoutCents: Math.round((expectedCpa * (1 + targetRoi)) / 50) * 50,
  };

  const daysSinceStop = {
    active: 0,
    paused: Math.round(between(random, 3, 24)),
    archived: Math.round(between(random, 26, 60)),
  }[campaign.status];
  const historyStart = addDays(today, 1 - HISTORY_DAYS);
  const from = campaign.createdAt > historyStart ? campaign.createdAt : historyStart;
  const to = addDays(today, -daysSinceStop);

  if (from > to) {
    return [];
  }
  return listDays({ from, to }).map((date) =>
    createDailyRow(campaign, date, profile, date === today ? getDayShare(now) : 1),
  );
}

export function createDemoData(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const campaigns = Array.from({ length: CAMPAIGN_COUNT }, (_, index) =>
    createCampaign(index, today),
  );

  return {
    campaigns,
    statistics: campaigns.flatMap((campaign) => createStatistics(campaign, now, today)),
  };
}
