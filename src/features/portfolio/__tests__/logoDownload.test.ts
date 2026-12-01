// Logos on demand: what is asked for, what a downloaded picture must look like, and what is remembered.
import { openMigratedTestDb } from '../../../data/db/openTestDb';
import { listStockLogoRows } from '../../../data/repo/stockLogos';
import { cleanPng, cleanSvg, downloadMissingLogos, isIdxStock, isUsStock, logoPath, logoSearchResults, logoUrls } from '../logoDownload';
import { writeLogo } from '../logoFiles';

jest.mock('../logoFiles', () => ({ writeLogo: jest.fn(async () => undefined), readLogo: jest.fn() }));

const SVG = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z" fill="#76b900"/></svg>';
const NOW = '2026-11-29T10:00:00+07:00';
const stock = (symbol: string, currency = 'USD', exchange = 'NASDAQ') => ({ symbol, currency, exchange });
const asked: string[] = [];
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const answer = (status: number, body = '', bytes = new Uint8Array(0)) => ({ status, ok: status < 300, text: async () => body, arrayBuffer: async () => bytes.buffer });

beforeEach(() => {
  asked.length = 0;
  jest.mocked(writeLogo).mockClear();
  global.fetch = jest.fn(async (url: string) => {
    asked.push(url);
    if (url.includes('SOFI')) return answer(200, '<svg><style>.a{fill:red}</style></svg>');
    if (url.includes('ZZZ')) return answer(404);
    if (url.includes('BUSY')) return answer(429);
    if (url.includes('HTML')) return answer(200, '<html></html>', new TextEncoder().encode('<html></html>'));
    if (url.includes('financialmodelingprep') && /(MBMA|CNTB)/.test(url)) return answer(404);
    if (url.includes('stockbit') && url.includes('CNTB')) return answer(403);
    return url.endsWith('.png') ? answer(200, '', PNG) : answer(200, SVG);
  }) as unknown as typeof fetch;
});

test('US listings, only the code is sent', () => {
  expect([isUsStock(stock('NVDA')), isUsStock(stock('BRK-B')), isUsStock(stock('VOD.L', 'GBP')), isUsStock(stock('BBCA.JK', 'IDR'))]).toEqual([true, true, false, false]);
  expect(logoUrls('brk-b')).toEqual(['https://logoapi.sh/icon/ticker/BRK.B.svg?fallback=none']);
  expect(logoPath(stock('SOUN', 'USD', 'NYSE Arca'))).toBe('stocks/NYSEArca/SOUN.svg');
});

test('search results: bare codes are US listings, ".JK" ones Indonesian, others are not asked', () => {
  const found = ['SOUN', 'BRK-B', 'VOD.L', 'BBCA.JK', '7203.T'].map(symbol => ({ symbol, exchange: 'X' }));
  expect(logoSearchResults(found).map(s => [s.symbol, s.currency])).toEqual([['SOUN', 'USD'], ['BRK-B', 'USD'], ['BBCA.JK', 'IDR']]);
});

test('an Indonesian stock gets a picture, unless one is already bundled; only a real PNG is kept', async () => {
  expect([isIdxStock(stock('ADRO.JK', 'IDR')), isIdxStock(stock('NVDA'))]).toEqual([true, false]);
  expect(logoUrls('adro.jk')).toEqual(['https://financialmodelingprep.com/image-stock/ADRO.JK.png', 'https://assets.stockbit.com/logos/companies/ADRO.png']);
  expect(logoPath(stock('LUCY.JK', 'IDR', 'Jakarta'))).toBe('stocks/Jakarta/LUCY.JK.png');
  expect(cleanPng(PNG.buffer)).not.toBeNull();
  expect(cleanPng(new TextEncoder().encode('<html></html>').buffer as ArrayBuffer)).toBeNull();

  const db = await openMigratedTestDb();
  // BBCA has its own artwork in the app
  const idx = ['BBCA', 'LUCY', 'HTML', 'MBMA', 'CNTB'].map(code => stock(`${code}.JK`, 'IDR', 'Jakarta'));
  expect(await downloadMissingLogos(db, idx, NOW)).toBe(2);
  expect(asked.map(u => u.replace(/^https:\/\/([^/]+)\/.*\//, '$1 ')).sort()).toEqual([
    'financialmodelingprep.com LUCY.JK.png',
    'financialmodelingprep.com HTML.JK.png',
    'financialmodelingprep.com MBMA.JK.png',
    'financialmodelingprep.com CNTB.JK.png',
    'assets.stockbit.com HTML.png',
    'assets.stockbit.com MBMA.png',
    'assets.stockbit.com CNTB.png',
  ].sort());
  expect(writeLogo).toHaveBeenCalledWith('stocks/Jakarta/LUCY.JK.png', expect.any(Uint8Array));
  expect((await listStockLogoRows(db)).map(r => [r.symbol, r.logo_path])).toEqual([
    ['CNTB.JK', null],
    ['HTML.JK', null],
    ['LUCY.JK', 'stocks/Jakarta/LUCY.JK.png'],
    ['MBMA.JK', 'stocks/Jakarta/MBMA.JK.png'],
  ]);
});

test('only a plain vector is drawn', () => {
  expect(cleanSvg(SVG)?.startsWith('<svg')).toBe(true);
  for (const bad of ['<html></html>', '<svg><script>x()</script></svg>', '<svg><image href="data:image/png;base64,AA"/></svg>', '<svg onload="x()"></svg>', '<svg><path fill="url(https://x.test/a)"/></svg>', '<svg><a href="https://x.test"></a></svg>']) {
    expect(cleanSvg(bad)).toBeNull();
  }
  expect(cleanSvg('<svg><linearGradient id="g"/><path fill="url(#g)"/></svg>')).not.toBeNull();
});

test('each held stock is asked once; a missing one is remembered; a busy service is tried again later', async () => {
  const db = await openMigratedTestDb();
  // AAPL and BBCA are bundled with the app: neither is asked for
  const held = [stock('AAPL'), stock('BBCA.JK', 'IDR', 'Jakarta'), stock('SOUN'), stock('SOUN'), stock('ZZZ'), stock('SOFI')];
  expect(await downloadMissingLogos(db, held, NOW)).toBe(1);
  expect(asked.map(u => u.split('/').pop())).toEqual(['SOUN.svg?fallback=none', 'ZZZ.svg?fallback=none', 'SOFI.svg?fallback=none']);
  expect(writeLogo).toHaveBeenCalledTimes(1);
  expect((await listStockLogoRows(db)).map(r => [r.symbol, r.logo_path])).toEqual([
    ['SOFI', null],
    ['SOUN', 'stocks/NASDAQ/SOUN.svg'],
    ['ZZZ', null],
  ]);

  asked.length = 0;
  await downloadMissingLogos(db, held, '2026-12-05T10:00:00+07:00');
  expect(asked).toEqual([]);
  await downloadMissingLogos(db, held, '2027-01-05T10:00:00+07:00'); // the missing ones, a month on
  expect(asked).toHaveLength(2);

  asked.length = 0;
  const arrivals = jest.fn();
  expect(await downloadMissingLogos(db, [stock('BUSY'), stock('BA'), stock('BB'), stock('BC'), stock('NEXT')], NOW, arrivals)).toBe(3);
  expect(asked).toHaveLength(4); // the group in flight finishes; no further group
  expect(arrivals).toHaveBeenCalledTimes(1);
  expect((await listStockLogoRows(db)).some(r => r.symbol === 'BUSY' || r.symbol === 'NEXT')).toBe(false);
});
