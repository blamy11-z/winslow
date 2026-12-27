// Walks through the whole life of a letter with real transactions on the test network, through the same code the
// pages use.
//
//   node scripts/smoke.mjs
//
// It uses a second copy of the contract, so its letters never appear on the site.

import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openSite } from './lib/site.mjs';

const { contracts } = JSON.parse(readFileSync(new URL('../deployment.json', import.meta.url), 'utf8'));
process.env.VITE_LETTERS ??= contracts.lettersForTests.address;

const site = await openSite();
const life = await site.load('letters');

/** Swaps what this "browser" keeps, as if the page were open on someone else's phone. */
const phones = {};
let current;
function as(person) {
  if (current) phones[current] = Object.fromEntries(['winslow.wallet', 'winslow.letters', 'winslow.held'].map((name) => [name, localStorage.getItem(name)]));
  localStorage.clear();
  for (const [name, value] of Object.entries(phones[person] ?? {})) if (value) localStorage.setItem(name, value);
  current = person;
}

let steps = 0;
const report = (text, hash = '') => console.log(`${String(++steps).padStart(2)}  ${text}${hash ? `\n    ${hash}` : ''}`);
function expect(what, actual, wanted) {
  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error(`${what}: expected ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`);
}
async function refused(what, code, call) {
  const error = await call().then(() => null, (reason) => reason);
  if (error?.code !== code) throw new Error(`${what}: expected ${code}, got ${error?.code ?? 'no refusal'} ${error?.message ?? ''}`);
  report(`${what}: refused, "${error.message}"`);
}
const until = (time) => new Promise((done) => setTimeout(done, Math.max(0, time - Date.now())));

try {
  as('dad');
  const words = 'Dear Emma,\nyou are three days old and you just sneezed.';
  const photo = { type: 'image/webp', bytes: new Uint8Array(randomBytes(110_000)) };
  const opensAt = Date.now() + 100_000;
  const made = await life.sealLetter({ content: { text: words, photo }, outside: { to: 'Emma', from: 'Dad' }, opensAt, gift: 5_000 });
  report(`letter ${made.id} sealed with a 110 KB photo and $50 inside`, made.hash);
  const letter = await life.readLetter(made.id);
  expect('money inside', [letter.amount, letter.gifts, letter.taken], [5_000, 1, false]);
  expect('the day', Math.abs(letter.opensAt - opensAt) <= 3_000, true);

  as('grandma');
  expect('the outside', await life.outsideOf(letter, made.link), { to: 'Emma', from: 'Dad' });
  report('found in the history of its ledger, the outside can be read with the link');
  await refused('reading it early', 'TooEarly', () => life.openLetter(letter, made.link));
  await refused('taking the money early', 'TooEarly', () => life.takeMoney(made.id, made.link));
  const gift = await life.giveMoney(made.id, 2_500);
  report('grandma put $25 in', gift.hash);
  await refused('bringing the signature of a moment that has not come', 'TooEarly', () => life.keepSignature(letter.round));

  await until(letter.opensAt + 7_000);
  as('emma');
  const inside = await life.openLetter(letter, made.link);
  expect('the words', inside.text, words);
  expect('the photo', Buffer.from(inside.photo.bytes).equals(Buffer.from(photo.bytes)), true);
  report('opened on time: the same words and the same photo');
  await refused('a wrong link', 'BadLink', () => life.openLetter(letter, 'AAAAAAAAAAAAAAAAAAAAAA'));
  await refused('taking the money with a wrong link', 'BadLink', () => life.takeMoney(made.id, 'AAAAAAAAAAAAAAAAAAAAAA'));
  const before = await life.myBalance();
  const taken = await life.takeMoney(made.id, made.link);
  expect('money received', (await life.myBalance()) - before, 7_500);
  report('emma took the $75', taken.hash);
  await refused('taking it twice', 'AlreadyTaken', () => life.takeMoney(made.id, made.link));

  const kept = await life.keepSignature(letter.round);
  report('the contract checked the signature of the clock and keeps it', kept.hash);
  expect('kept', await life.isKept(letter.round), true);
  expect('nothing to do the second time', await life.keepSignature(letter.round), null);
  const answers = globalThis.fetch;
  globalThis.fetch = (address, options) => (String(address).includes('drand') ? Promise.reject(new Error('gone')) : answers(address, options));
  expect('the words without the clock', (await life.openLetter(letter, made.link)).text, words);
  globalThis.fetch = answers;
  report('opened again with the clock switched off');

  as('dad');
  const open = await life.sealLetter({ content: { text: 'Snow in Austin.' }, outside: { to: 'Everyone', from: 'Sam' }, opensAt: Date.now() + 3_600_000, gift: 0, title: 'What I think will happen' });
  report('a letter for everyone sealed', open.hash);
  expect('it is on the public list', (await life.publicLetters()).letters[0].everyone, { title: 'What I think will happen', link: open.link });
  const sent = await life.readLetter(open.id);
  const held = { hash: sent.hash, link: open.link, to: 'Everyone', from: 'Sam', writer: sent.from, after: 0, at: Date.now() };
  localStorage.removeItem('winslow.letters');
  localStorage.setItem('winslow.held', JSON.stringify([{ ...held, writer: letter.from.replace(/.$/, 'A') }, held]));
  expect('the letter on its way, by its writer only', await life.findHeld(), [{ id: open.id, link: open.link, opensAt: sent.opensAt, missing: 0 }]);
  report('the page closed while sealing: the letter and its link are still there');
  await refused('more money than there is', 'TransferRefused', () => life.sealLetter({ content: { text: 'x' }, outside: { to: '', from: '' }, opensAt: Date.now() + 3_600_000, gift: 99_999_900 }));
  await refused('money in a public letter', 'PublicLetter', () => life.giveMoney(open.id, 100));
  await refused('a day in the past', 'BadDay', () => life.sealLetter({ content: { text: 'x' }, outside: { to: '', from: '' }, opensAt: Date.now() - 1, gift: 0 }));
  console.log(`All ${steps} steps passed.`);
} catch (error) {
  console.error(`Stopped after step ${steps}: ${error.stack}`);
  process.exitCode = 1;
} finally {
  await site.close();
}
