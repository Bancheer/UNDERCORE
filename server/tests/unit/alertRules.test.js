import { describe, expect, it } from 'vitest';
import { getAlertMessage, getAlerts } from '../../src/services/alertRules.js';

const RULES = { negativeProfit: true, budgetExceeded: true, lowRoi: true, minRoi: 10 };
const GOOD_DAY = {
  campaignName: 'Facebook PL',
  date: '2026-01-15',
  spend: '100.00',
  revenue: '150.00',
  profit: '50.00',
  roi: 50,
  budgetExcess: '-20.00',
};
const LOSS = { ...GOOD_DAY, spend: '500.00', revenue: '320.00', profit: '-180.00' };
const WEAK = { ...GOOD_DAY, profit: '5.00', roi: 5 };

const getTypes = (day, rules = RULES, isFinished = true) =>
  getAlerts({ ...GOOD_DAY, ...day }, rules, isFinished).map((alert) => alert.type);

describe('getAlerts', () => {
  it.each([
    ['a good day', {}, []],
    ['a loss', { ...LOSS, roi: -36 }, ['negative_profit']],
    ['a loss of one cent', { profit: '-0.01', roi: 0 }, ['negative_profit']],
    ['zero profit', { profit: '0.00', roi: 0 }, ['low_roi']],
    ['ROI below the threshold', WEAK, ['low_roi']],
    ['ROI equal to the threshold', { profit: '10.00', roi: 10 }, []],
    ['no spend, so no ROI', { spend: '0.00', profit: '0.00', roi: null }, []],
    ['spend equal to the budget', { budgetExcess: '0.00' }, []],
    ['one cent over the budget', { budgetExcess: '0.01' }, ['budget_exceeded']],
    [
      'a loss over the budget',
      { ...LOSS, budgetExcess: '5.00' },
      ['budget_exceeded', 'negative_profit'],
    ],
  ])('%s', (_, day, types) => {
    expect(getTypes(day)).toEqual(types);
  });

  it('judges profit only when the day is over', () => {
    expect(getTypes({ ...LOSS, budgetExcess: '5.00' }, RULES, false)).toEqual([
      'budget_exceeded',
    ]);
  });

  it('respects switches. A hidden loss does not turn into a low ROI', () => {
    const off = { ...RULES, negativeProfit: false, budgetExceeded: false };
    expect(getTypes({ ...LOSS, roi: -36, budgetExcess: '5.00' }, off)).toEqual([]);
    expect(getTypes(WEAK, { ...RULES, lowRoi: false })).toEqual([]);
  });
});

it('writes a message for the chat', () => {
  const day = { ...LOSS, roi: -36 };
  const [alert] = getAlerts(day, RULES, true);
  expect(getAlertMessage(alert, day)).toBe(
    [
      'Campaign Alert',
      '',
      'Negative profit',
      'Campaign: Facebook PL',
      'Date: 2026-01-15',
      'Spend: $500.00',
      'Revenue: $320.00',
      'Profit: -$180.00',
      'ROI: -36.00%',
    ].join('\n'),
  );
});
