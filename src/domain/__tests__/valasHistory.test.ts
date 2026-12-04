// The Valas value over time: money added and the rates moving both show, a pocket with no rate is left out (never 0),
// today's point is the same total as v_account_balance, and one pocket's rate, value and facts.
import { openMigratedTestDb } from '../../data/db/openTestDb';
import { insertFxRate } from '../../data/repo/fx';
import { createAccount, createValasAccount } from '../accounts';
import { addTransfer } from '../transactions';
import { buildPocketHistory, buildValasHistory, getPocketFacts, getPocketHistory, getValasHistory, rateOn, withMarketRates, type PocketSeed, type RateEntry } from '../valasHistory';

const USD: PocketSeed = { currency: 'USD', minorFactor: 100, openingBalance: 10_000, openingDate: '2026-09-01' };
const RATES: RateEntry[] = [
  { currency: 'USD', date: '2026-10-01', rateE4: 160_000_000 },
  { currency: 'USD', date: '2026-10-20', rateE4: 165_000_000 },
];

describe('rateOn', () => {
  test('the newest rate on or before the day, else the oldest, else none', () => {
    expect(rateOn(RATES, 'USD', '2026-10-25')).toBe(165_000_000);
    expect(rateOn(RATES, 'USD', '2026-10-05')).toBe(160_000_000);
    expect(rateOn(RATES, 'USD', '2026-09-15')).toBe(160_000_000);
    expect(rateOn(RATES, 'SGD', '2026-10-25')).toBeNull();
  });
});

describe('buildValasHistory', () => {
  test('splits the change into money added and the rate moving, and ends at the current value', () => {
    // US$100 held, US$50 more bought on 15 Oct; the rate goes from Rp16.000 to Rp16.500 on 20 Oct
    const history = buildValasHistory({
      pockets: [USD],
      moves: [{ currency: 'USD', date: '2026-10-15', delta: 5_000 }],
      rates: RATES,
      range: '1M',
      today: '2026-10-28',
    });
    expect(history.startDate).toBe('2026-09-28');
    expect(history.startValue).toBe(1_600_000);
    expect(history.endValue).toBe(2_475_000);
    expect(history.changeAmount).toBe(875_000);
    expect(history.fromFlows).toBe(825_000); // US$50 at Rp16.500
    expect(history.fromRates).toBe(50_000); // US$100 × Rp500
    expect(history.points.map(p => p.date)).toEqual(expect.arrayContaining(['2026-10-15', '2026-10-20', '2026-10-28']));
    expect(history.rateDays).toBe(2);
    expect(history.incomplete).toBe(false);
  });

  test('a pocket with money and no rate is left out and flagged', () => {
    const history = buildValasHistory({
      pockets: [USD, { currency: 'SGD', minorFactor: 100, openingBalance: 2_000, openingDate: '2026-09-01' }],
      moves: [],
      rates: RATES,
      range: '6M',
      today: '2026-10-28',
    });
    expect(history.endValue).toBe(1_650_000);
    expect(history.incomplete).toBe(true);
  });
});

describe('buildPocketHistory', () => {
  test('the rate line, the rupiah value, and the high and low over the range', () => {
    const history = buildPocketHistory({ pocket: USD, moves: [], rates: RATES, range: '1M', today: '2026-10-28' });
    expect(history.rate[0].value).toBe(160_000_000);
    expect(history.rate[history.rate.length - 1].value).toBe(165_000_000);
    expect(history.value[history.value.length - 1].value).toBe(1_650_000);
    expect(history.rateStats).toMatchObject({ changeAmount: 5_000_000, changeBp: 313, high: { rateE4: 165_000_000, date: '2026-10-20' }, low: { rateE4: 160_000_000 } });
  });

  test('without any rate there is no rate or value line, only the amount', () => {
    const history = buildPocketHistory({ pocket: USD, moves: [], rates: [], range: '1M', today: '2026-10-28' });
    expect(history.hasRate).toBe(false);
    expect(history.rate).toEqual([]);
    expect(history.rateStats).toBeNull();
    expect(history.balance[0].value).toBe(10_000);
  });
});

describe('reads', () => {
  const NOW = '2026-10-28T10:00:00+07:00';

  test('the last point is the account total, and the facts of a pocket', async () => {
    const db = await openMigratedTestDb();
    const bca = await createAccount(db, { name: 'BCA', type: 'bank', openingBalance: 5_000_000, openingDate: '2026-01-01' }, NOW);
    const valas = await createValasAccount(db, { name: 'Valas', openingDate: '2026-01-01', pockets: [{ currency: 'USD', openingBalance: 25_000 }, { currency: 'SGD', openingBalance: 20_000 }] }, NOW);
    await insertFxRate(db, 'USD', 160_000_000, '2026-10-01T09:00:00+07:00', 'api');
    await insertFxRate(db, 'SGD', 125_000_000, '2026-10-01T09:00:00+07:00', 'api');
    await insertFxRate(db, 'USD', 162_500_000, '2026-10-28T09:00:00+07:00', 'api');
    // Rp1.625.000 changed into US$100
    await addTransfer(db, { accountId: bca, currency: 'IDR', toAccountId: valas, toCurrency: 'USD', amount: 1_625_000, amountTo: 10_000, occurredOn: '2026-10-10' }, NOW);

    const total = await db.getFirstAsync<{ balance: number }>('select balance from v_account_balance where id = $id', { $id: valas });
    const history = await getValasHistory(db, valas, '1M', NOW);
    expect(history.endValue).toBe(total!.balance);
    expect(history.endValue).toBe(8_187_500); // US$350 × 16.250 + S$200 × 12.500
    expect(history.fromFlows).toBe(1_625_000);
    expect(history.fromRates).toBe(62_500); // the US$250 held at the start × Rp250

    const pocket = await getPocketHistory(db, valas, 'USD', '1M', NOW);
    expect(pocket?.rateStats?.last).toBe(162_500_000);
    expect(await getPocketHistory(db, valas, 'JPY', '1M', NOW)).toBeNull();

    const facts = await getPocketFacts(db, valas, 'USD', '2026-10');
    expect(facts).toMatchObject({ balance: 35_000, valueIdr: 5_687_500, rateSource: 'api', rateCount: 2, monthIn: 10_000, monthOut: 0, records: 1, boughtRateE4: 162_500_000 });
  });
});

describe('withMarketRates', () => {
  const stored: RateEntry[] = [{ currency: 'USD', date: '2026-10-01', rateE4: 160_000_000 }];
  const market = {
    USD: [
      { date: '2026-10-26', rateE4: 163_000_000 },
      { date: '2026-10-27', rateE4: 164_000_000 },
      { date: '2026-10-28', rateE4: 999_000_000 }, // today from the market is dropped: today is the stored rate
    ],
    SGD: [
      { date: '2026-10-26', rateE4: 125_000_000 },
      { date: '2026-10-27', rateE4: 126_000_000 },
    ],
  };

  test('market days before today, the stored rate today, and nothing for a currency with no stored rate', () => {
    expect(withMarketRates(stored, market, '2026-10-28')).toEqual([
      { currency: 'USD', date: '2026-10-26', rateE4: 163_000_000 },
      { currency: 'USD', date: '2026-10-27', rateE4: 164_000_000 },
      { currency: 'USD', date: '2026-10-28', rateE4: 160_000_000 },
    ]);
  });

  test('a single market day is not enough: the stored rates stay', () => {
    expect(withMarketRates(stored, { USD: [{ date: '2026-10-27', rateE4: 1 }] }, '2026-10-28')).toEqual(stored);
  });
});
