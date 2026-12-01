// MONO's own "waiting for review" notification is decided natively (ReviewNotice.kt), because MONO is usually closed
// when a bank notification arrives. It must agree with the reader in JavaScript: a payment that lands in the review list
// has to ring, and what the reader throws away must not ring (the list would open empty). The Kotlin patterns are read
// from the source file and tried here.
import { readFileSync } from 'fs';
import { join } from 'path';

import { AMBIGUOUS, EXPENSE, INCOME, parseGeneric, WEAK_MONEY_WORDS } from '../parsers/generic';

const source = readFileSync(join(process.cwd(), 'modules/notification-listener/android/src/main/java/expo/modules/mononotificationlistener/ReviewNotice.kt'), 'utf8');

function pattern(name: string, flags = 'i'): RegExp {
  const found = source.match(new RegExp(`private val ${name} = Regex\\("(.*)", RegexOption\\.IGNORE_CASE\\)`));
  if (!found) throw new Error(`no pattern ${name} in ReviewNotice.kt`);
  return new RegExp(found[1].replace(/\\\\/g, '\\'), flags);
}

// The same steps as ReviewNotice.looksLikeMoney.
function rings(message: string): boolean {
  const paid = [...message.matchAll(pattern('amount', 'gi'))].some(m => {
    const before = message.slice(Math.max(0, m.index - 28), m.index);
    return !pattern('notThePayment').test(before) || pattern('topUp').test(before);
  });
  return paid && pattern('money').test(message) && !pattern('never').test(message) && (!pattern('advert').test(message) || pattern('done').test(message));
}

test('every word the reader takes as money moving also rings', () => {
  for (const word of [...EXPENSE, ...INCOME, ...AMBIGUOUS, ...WEAK_MONEY_WORDS]) {
    const text = `${word} Rp25.000`;
    expect([word, parseGeneric(null, text) !== null]).toEqual([word, true]);
    expect([word, rings(text)]).toEqual([word, true]);
  }
});

test('a top-up is the payment, a balance after it is not', () => {
  expect(parseGeneric(null, 'Isi saldo Rp50.000 berhasil. Saldo kamu Rp75.000')?.amountIdr).toBe(50_000);
  expect(parseGeneric(null, 'Top up saldo Rp50.000 berhasil')?.amountIdr).toBe(50_000);
  expect(rings('Top up saldo Rp50.000 berhasil')).toBe(true);
});

test('what the reader throws away does not ring', () => {
  for (const text of [
    'Pembayaran Rp25.000. Kode OTP 123456',
    'Login berhasil, transfer Rp25.000',
    'Jangan bagikan apa pun. Pembayaran Rp25.000',
    'Tagihan kamu Rp25.000, segera bayar',
    'Reminder pembayaran Rp25.000',
    'Pembayaran berhasil. Saldo kamu Rp25.000',
    'Saldo kamu Rp25.000',
    'Info Rp25.000 untuk kamu',
    'Promo! Dapatkan hadiah Rp25.000',
  ]) {
    expect([text, parseGeneric(null, text)]).toEqual([text, null]);
    expect([text, rings(text)]).toEqual([text, false]);
  }
});
