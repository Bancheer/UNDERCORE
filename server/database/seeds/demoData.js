/*
 * Synthetic data for development. The numbers look random but depend only on the
 * campaign and the day, so everyone who runs the seed on the same day gets the same
 * history. Money is counted in whole cents here and becomes a decimal string at the end.
 */

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const HISTORY_DAYS = 90;
const NOTIFICATION_DAYS = 3;
const MIN_ROI_PERCENT = 10; // the default in notification_settings

const USERS = [
  { id: 1, full_name: 'Alex Morgan', email: 'demo@undercore.example', role: 'admin' },
  {
    id: 2,
    full_name: 'Nina Kovac',
    email: 'nina@undercore.example',
    role: 'media_buyer',
  },
  { id: 3, full_name: 'Tom Becker', email: 'tom@undercore.example', role: 'media_buyer' },
  { id: 4, full_name: 'Sara Lind', email: 'sara@undercore.example', role: 'media_buyer' },
  { id: 5, full_name: 'Leo Marin', email: 'leo@undercore.example', role: 'media_buyer' },
  { id: 6, full_name: 'Ida Novak', email: 'ida@undercore.example', role: 'media_buyer' },
];
const ADMIN_ID = 1;

/** cpcCents: usual click price. ctr and cvr: usual click and conversion rates. */
const SOURCES = [
  { id: 1, name: 'Facebook Ads', cpcCents: 92, ctr: 0.016, cvr: 0.034 },
  { id: 2, name: 'TikTok Ads', cpcCents: 48, ctr: 0.011, cvr: 0.017 },
  { id: 3, name: 'Google Ads', cpcCents: 164, ctr: 0.042, cvr: 0.052 },
  { id: 4, name: 'Instagram', cpcCents: 78, ctr: 0.012, cvr: 0.026 },
  { id: 5, name: 'YouTube', cpcCents: 61, ctr: 0.008, cvr: 0.019 },
  { id: 6, name: 'Other', cpcCents: 35, ctr: 0.006, cvr: 0.012 },
];
// Campaigns of this source are not connected to an integration: people enter their numbers
const MANUAL_SOURCE_ID = 6;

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

/** 1245000 -> "12450.00" */
function centsToMoney(cents) {
  return (cents / 100).toFixed(2);
}

function addDays(isoDate, days) {
  return new Date(Date.parse(isoDate) + days * DAY_MS).toISOString().slice(0, 10);
}

function hoursBefore(now, hours) {
  return new Date(now.getTime() - hours * HOUR_MS).toISOString();
}

function getStatus(index) {
  if (index % 12 === 7) return 'draft';
  if (index % 9 === 4) return 'archived';
  if (index % 5 === 3) return 'paused';
  return 'active';
}

/** Facts about a campaign that are not stored but shape its statistics. */
function createProfile(campaignId, source) {
  const random = createRandom(`profile:${campaignId}`);
  const quality = between(random, 0.8, 1.25);
  const targetRoi = between(random, -0.38, 0.72);
  const expectedCpa = source.cpcCents / (source.cvr * quality);

  return {
    source,
    quality,
    payoutCents: Math.round((expectedCpa * (1 + targetRoi)) / 50) * 50,
    daysSinceStop: {
      paused: Math.round(between(random, 3, 24)),
      archived: Math.round(between(random, 26, 60)),
    },
  };
}

function createCampaign(index, today) {
  const id = FIRST_CAMPAIGN_ID + index;
  const random = createRandom(`campaign:${id}`);
  const status = getStatus(index);
  const [offer, vertical] = OFFERS[index % OFFERS.length];
  const countryCode = pick(random, COUNTRY_CODES);
  const source = pick(random, SOURCES);
  const name = `${offer} / ${countryCode} / ${pick(random, ANGLES)}`;
  const budgetCents = Math.round(between(random, 6, 60)) * 1000;

  // Newer campaigns have bigger ids and later creation dates.
  const age = status === 'draft' ? 3 + (index % 9) : 175 - index * 3;
  const createdOn = addDays(today, -age);
  const profile = createProfile(id, source);
  const lastDay = addDays(today, -(profile.daysSinceStop[status] ?? 0));
  const archivedAt =
    status === 'archived' ? `${addDays(lastDay, 1)}T08:00:00.000Z` : null;
  const createdAt = `${createdOn}T00:00:00.000Z`;

  return {
    row: {
      id,
      name,
      status,
      traffic_source_id: source.id,
      assigned_user_id: 2 + (index % 5),
      country_code: countryCode,
      vertical,
      daily_budget: centsToMoney(budgetCents),
      external_id: source.id === MANUAL_SOURCE_ID ? null : `mock-${id}`,
      archived_at: archivedAt,
      created_at: createdAt,
      updated_at: archivedAt ?? createdAt,
    },
    budgetCents,
    createdOn,
    lastDay,
    profile,
  };
}

function createDailyRow({ row, budgetCents, profile }, date, dayShare) {
  const { source, quality, payoutCents } = profile;
  const random = createRandom(`${row.id}:${date}`);
  const weekday = new Date(date).getUTCDay();
  const weekendFactor = weekday === 0 || weekday === 6 ? 0.84 : 1;

  // Money leads to clicks, clicks lead to conversions, conversions bring revenue.
  const spendCents = budgetCents * between(random, 0.76, 1.06) * weekendFactor * dayShare;
  const clicks = Math.round(spendCents / (source.cpcCents * between(random, 0.88, 1.14)));
  const conversions = Math.round(
    clicks * source.cvr * quality * between(random, 0.72, 1.28),
  );

  return {
    campaign_id: row.id,
    date,
    impressions: Math.round(clicks / (source.ctr * between(random, 0.85, 1.15))),
    clicks,
    conversions,
    spend: centsToMoney(Math.round(spendCents)),
    revenue: centsToMoney(conversions * payoutCents),
    data_source: row.external_id ? 'mock' : 'manual',
  };
}

function createStatistics(campaign, now, today) {
  if (campaign.row.status === 'draft') {
    return [];
  }

  const historyStart = addDays(today, 1 - HISTORY_DAYS);
  const firstDay = campaign.createdOn > historyStart ? campaign.createdOn : historyStart;
  // Today is not over yet, so it gets only the share of the UTC day that has passed.
  const todayShare = (now.getTime() % DAY_MS) / DAY_MS;
  const rows = [];

  for (let date = firstDay; date <= campaign.lastDay; date = addDays(date, 1)) {
    rows.push(createDailyRow(campaign, date, date === today ? todayShare : 1));
  }
  return rows;
}

const NOTE_TEXTS = [
  'New creative set is ready. Compare CPA after three full days.',
  'Raise the daily budget only if ROI stays above 20% for a week.',
  'Weekend traffic converts worse here. Watch Saturday spend.',
];

function createNotes(campaigns, now) {
  return campaigns
    .filter(({ row }) => row.status !== 'draft')
    .map(({ row }, index) => {
      const createdAt = hoursBefore(now, 30 + index * 7);
      return {
        campaign_id: row.id,
        author_id: row.assigned_user_id,
        body: NOTE_TEXTS[index % NOTE_TEXTS.length],
        created_at: createdAt,
        updated_at: createdAt,
      };
    });
}

/** Eight runs, one every six hours, oldest first. One of them has failed. */
function createSyncLogs(campaigns, now) {
  const syncedCount = campaigns.filter(
    ({ row }) => row.status === 'active' && row.external_id,
  ).length;

  return Array.from({ length: 8 }, (_, index) => {
    const isFailed = index === 4;
    const hoursAgo = 1 + (7 - index) * 6;

    return {
      trigger_type: 'schedule',
      status: isFailed ? 'failed' : 'success',
      records_processed: isFailed ? 0 : syncedCount,
      error_code: isFailed ? 'TIMEOUT' : null,
      error_message: isFailed ? 'The provider did not answer in 10 seconds' : null,
      started_at: hoursBefore(now, hoursAgo),
      finished_at: hoursBefore(now, hoursAgo - (isFailed ? 10 : 2) / 3600),
    };
  });
}

/** Applies the notification rules to one day of one campaign. */
function getAlerts({ row, budgetCents }, day) {
  const spendCents = Math.round(Number(day.spend) * 100);
  const profitCents = Math.round(Number(day.revenue) * 100) - spendCents;
  const roi = spendCents === 0 ? null : (profitCents / spendCents) * 100;
  const alerts = [];

  if (profitCents < 0) {
    alerts.push({
      type: 'negative_profit',
      title: 'Negative profit',
      message: row.name,
      value: centsToMoney(profitCents),
    });
  } else if (roi !== null && roi < MIN_ROI_PERCENT) {
    // A loss is reported above, a second message about the same day adds nothing.
    alerts.push({
      type: 'low_roi',
      title: `ROI below ${MIN_ROI_PERCENT}%`,
      message: row.name,
      value: roi.toFixed(2),
    });
  }
  if (spendCents > budgetCents) {
    alerts.push({
      type: 'budget_exceeded',
      title: 'Daily budget exceeded',
      message: row.name,
      value: centsToMoney(spendCents - budgetCents),
    });
  }
  return alerts;
}

/** Alerts for the last full days. The administrator and the assigned buyer get a copy. */
function createNotifications(campaigns, statistics, today) {
  const firstDate = addDays(today, -NOTIFICATION_DAYS);
  const campaignById = new Map(campaigns.map((campaign) => [campaign.row.id, campaign]));

  return statistics
    .filter((day) => day.date >= firstDate && day.date < today)
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .flatMap((day) => {
      const campaign = campaignById.get(day.campaign_id);
      const createdAt = `${addDays(day.date, 1)}T00:05:00.000Z`;
      const isOld = day.date < addDays(today, -1);

      return getAlerts(campaign, day).flatMap((alert) =>
        [ADMIN_ID, campaign.row.assigned_user_id].map((userId) => ({
          user_id: userId,
          campaign_id: day.campaign_id,
          ...alert,
          dedupe_key: `${alert.type}:${day.campaign_id}:${day.date}`,
          read_at: isOld ? createdAt : null,
          created_at: createdAt,
        })),
      );
    });
}

function createSyncNotifications(syncLogs) {
  // Only a change is news: the failure itself and the first success after it
  const changes = syncLogs.filter(
    (log, index) => index > 0 && log.status !== syncLogs[index - 1].status,
  );

  return changes.map((log) => {
    const isFailed = log.status === 'failed';
    return {
      user_id: ADMIN_ID,
      campaign_id: null,
      type: isFailed ? 'sync_failed' : 'sync_completed',
      title: isFailed ? 'Synchronization failed' : 'Synchronization works again',
      message: isFailed
        ? `Mock statistics API: ${log.error_message}`
        : 'Mock statistics API',
      value: null,
      dedupe_key: `sync:mock:${log.started_at}`,
      read_at: null,
      created_at: log.finished_at,
    };
  });
}

const ACTIVITY_ACTIONS = ['updated', 'changed status', 'updated', 'added a note'];

/** About a week of history, oldest first. */
function createActivity(campaigns, now) {
  return Array.from({ length: 36 }, (_, index) => {
    const random = createRandom(`activity:${index}`);
    const { row } = pick(random, campaigns);
    const action = pick(random, ACTIVITY_ACTIONS);

    return {
      user_id: row.assigned_user_id,
      action,
      entity_type: 'campaign',
      entity_id: row.id,
      entity_name: row.name,
      details: action === 'changed status' ? { status: row.status } : {},
      created_at: hoursBefore(now, 2 + index * 4.6 + random() * 3),
    };
  }).reverse();
}

/** Returns rows for every table. Property names are the same as column names. */
export function createDemoData(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const campaigns = Array.from({ length: CAMPAIGN_COUNT }, (_, index) =>
    createCampaign(index, today),
  );
  const statistics = campaigns.flatMap((campaign) =>
    createStatistics(campaign, now, today),
  );
  const syncLogs = createSyncLogs(campaigns, now);

  return {
    users: USERS.map((user, index) => ({
      ...user,
      last_login_at: hoursBefore(now, index * 9.4),
    })),
    trafficSources: SOURCES.map(({ id, name }) => ({ id, name })),
    campaigns: campaigns.map((campaign) => campaign.row),
    statistics,
    notes: createNotes(campaigns, now),
    syncLogs,
    notifications: [
      ...createNotifications(campaigns, statistics, today),
      ...createSyncNotifications(syncLogs),
    ],
    activityLogs: createActivity(campaigns, now),
  };
}
