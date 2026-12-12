// The position for AI chat drafts (the map, CLAUDE.md rule 9): taken on the phone, never part of what goes to the model,
// only kept on drafts dated today, and written only while both location switches are on.
import { openMigratedTestDb } from '../../../data/db/openTestDb';
import { setSetting } from '../../../data/repo/settings';
import { createAccount } from '../../../domain/accounts';
import type { CapturedLocation } from '../../location/capture';
import { removeDraftLocation, saveSelected, sendMessage, type ChatEnv } from '../chatActions';
import { useChatStore } from '../chatStore';
import { attachLocation, locationForDraft } from '../draft';
import { processResponse, type InterpretResult } from '../interpret';
import { parseAiResponse } from '../schema';
import { replyText } from './fixtures';

const NOW = '2026-10-28T12:41:09+07:00';
const TODAY = '2026-10-28';
const FIX: CapturedLocation = { latE6: -6123457, lngE6: 106812346, accuracyM: 25, capturedAt: '2026-10-28T05:41:00.000Z', source: 'current' };

async function setup({ enabled = true, auto = true, fix = FIX as CapturedLocation | null } = {}) {
  useChatStore.getState().reset();
  const db = await openMigratedTestDb();
  await createAccount(db, { name: 'GoPay', type: 'ewallet', openingBalance: 312500, openingDate: '2026-01-01' }, NOW);
  await setSetting(db, 'location_enabled', enabled ? '1' : '0');
  await setSetting(db, 'location_auto', auto ? '1' : '0');

  let reply = replyText('create_transactions', [{ amount: 25000, amount_text: '25rb', description: 'Kopi', category: 'Food & drink', account: 'GoPay' }]);
  const calls: unknown[][] = [];
  const interpret = jest.fn(async (message: string, ctx: Parameters<typeof processResponse>[2], ...rest: unknown[]): Promise<InterpretResult> => {
    calls.push([message, ctx, ...rest]);
    return processResponse(parseAiResponse(reply) as NonNullable<ReturnType<typeof parseAiResponse>>, message, ctx);
  }) as unknown as NonNullable<ChatEnv['interpret']>;
  const env: ChatEnv = {
    db,
    invalidate: async () => {},
    showToast: () => {},
    isHidden: () => false,
    now: () => NOW,
    today: () => TODAY,
    captureLocation: async () => fix,
    interpret,
  };
  const lastCard = () => {
    const m = [...useChatStore.getState().messages].reverse().find(x => x.role === 'assistant');
    if (m?.role !== 'assistant' || m.content.type !== 'drafts') throw new Error('no draft card');
    return { id: m.id, content: m.content };
  };
  const locations = () => db.getAllAsync<{ lat_e6: number; lng_e6: number; source: string | null; place_name: string | null }>('select lat_e6, lng_e6, source, place_name from transaction_locations');
  return { db, env, calls, lastCard, locations, setReply: (text: string) => (reply = text) };
}

// The position arrives after the drafts; let its promise settle.
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('which drafts get the position', () => {
  const draft = (date: string) => ({ date, location: null as CapturedLocation | null });

  test('only drafts dated today keep it; yesterday and earlier get none', () => {
    const [today, yesterday] = attachLocation([draft(TODAY), draft('2026-10-27')], FIX, TODAY);
    expect(today.location).toEqual(FIX);
    expect(yesterday.location).toBeNull();
    expect(locationForDraft({ date: '2026-10-27', location: FIX }, TODAY)).toBeNull();
    expect(locationForDraft({ date: TODAY, location: FIX }, TODAY)).toEqual(FIX);
  });
});

describe('sending and saving', () => {
  test('the position never goes to the model, and is put on the draft afterwards', async () => {
    const f = await setup();
    await sendMessage(f.env, 'kopi 25rb pake gopay');
    await settle();

    const sent = JSON.stringify(f.calls);
    expect(sent).not.toContain(String(FIX.latE6));
    expect(sent).not.toContain(String(FIX.lngE6));
    expect(sent).not.toMatch(/-6\.12|106\.81|latE6|lngE6|location/);
    expect(f.lastCard().content.drafts[0].location).toEqual(FIX);
  });

  test('Simpan writes the location with its source; the transaction and the location are one write', async () => {
    const f = await setup();
    await sendMessage(f.env, 'kopi 25rb pake gopay');
    await settle();
    expect(await saveSelected(f.env, f.lastCard().id)).toBe(true);
    expect(await f.locations()).toEqual([{ lat_e6: FIX.latE6, lng_e6: FIX.lngE6, source: 'current', place_name: null }]);
  });

  test('"Hapus" on the draft saves it without a location', async () => {
    const f = await setup();
    await sendMessage(f.env, 'kopi 25rb pake gopay');
    await settle();
    removeDraftLocation(f.lastCard().id);
    expect(f.lastCard().content.drafts[0].location).toBeNull();
    await saveSelected(f.env, f.lastCard().id);
    expect(await f.locations()).toEqual([]);
  });

  test('a draft dated yesterday is saved without a location', async () => {
    const f = await setup();
    f.setReply(replyText('create_transactions', [{ amount: 25000, amount_text: '25rb', description: 'Kopi', category: 'Food & drink', account: 'GoPay', date: '2026-10-27' }]));
    await sendMessage(f.env, 'kemarin kopi 25rb pake gopay');
    await settle();
    expect(f.lastCard().content.drafts[0].location).toBeNull();
    await saveSelected(f.env, f.lastCard().id);
    expect(await f.locations()).toEqual([]);
  });

  test('a date changed to yesterday after the position arrived still saves no location (checked again at Simpan)', async () => {
    const f = await setup();
    await sendMessage(f.env, 'kopi 25rb pake gopay');
    await settle();
    const card = f.lastCard();
    useChatStore.getState().updateContent(card.id, c => (c.type === 'drafts' ? { ...c, drafts: c.drafts.map(d => ({ ...d, date: '2026-10-27' })) } : c));
    await saveSelected(f.env, card.id);
    expect(await f.locations()).toEqual([]);
  });

  test('with "Include automatic records" off, or the main switch off, nothing is stored', async () => {
    for (const switches of [{ enabled: true, auto: false }, { enabled: false, auto: true }]) {
      const f = await setup(switches);
      await sendMessage(f.env, 'kopi 25rb pake gopay');
      await settle();
      await saveSelected(f.env, f.lastCard().id);
      expect(await f.locations()).toEqual([]);
    }
  });

  test('no fix (no permission, timeout): the draft is saved as usual, without a location', async () => {
    const f = await setup({ fix: null });
    expect(await sendMessage(f.env, 'kopi 25rb pake gopay')).toBe('sent');
    await settle();
    expect(await saveSelected(f.env, f.lastCard().id)).toBe(true);
    expect(await f.locations()).toEqual([]);
  });
});
