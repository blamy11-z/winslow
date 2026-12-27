// Round 1000 of the clock was signed in August 2023, so its signature is real and will never change.
import { expect, test } from 'vitest';
import { roundAt, timeOf } from './clock.ts';
import { claimSeed, linkBytes, linkText, newLink, open, readOutside, seal } from './sealing.ts';

const ROUND = 1000;
const SIGNATURE = 'b44679b9a59af2ec876b1a6b1ad52ea9b1615fc3982b19576350f93447cb1125e342b73a8dd2bacbe47e4b6b63ed5e39';
const letter = { text: 'Dear Emma,\nyou are three days old. 🙂', photo: { type: 'image/webp', bytes: Uint8Array.of(1, 2, 3) } };
const outside = { to: 'Emma', from: 'Dad' };

test('a letter comes back as it was, once the clock has signed', async () => {
  const link = newLink();
  const sealed = await seal(letter, outside, link, ROUND);
  expect(await readOutside(sealed, link)).toEqual(outside);
  expect(await open(sealed, link, SIGNATURE)).toEqual({ ...letter, voice: undefined });
});

test('the clock without the link opens nothing', async () => {
  const sealed = await seal(letter, outside, newLink(), ROUND);
  await expect(open(sealed, newLink(), SIGNATURE)).rejects.toMatchObject({ code: 'BadLink' });
  await expect(readOutside(sealed, newLink())).rejects.toMatchObject({ code: 'BadLink' });
});

test('the link without the right signature opens nothing', async () => {
  const link = newLink();
  const sealed = await seal(letter, outside, link, ROUND + 1);
  await expect(open(sealed, link, SIGNATURE)).rejects.toMatchObject({ code: 'TooEarly' });
});

test('one changed byte is noticed', async () => {
  const link = newLink();
  const sealed = await seal(letter, outside, link, ROUND);
  sealed[sealed.length - 1]! ^= 1;
  await expect(open(sealed, link, SIGNATURE)).rejects.toMatchObject({ code: 'BadLink' });
});

test('the sealed letter shows neither its words nor its exact length', async () => {
  const link = newLink();
  const short = await seal({ text: 'Yes' }, outside, link, ROUND);
  const long = await seal({ text: 'No, and here is why it could never have worked.' }, outside, link, ROUND);
  expect(short.length).toBe(long.length);
  expect(new TextDecoder().decode(short)).not.toMatch(/Yes|Emma|Dad/);
});

test('links survive being written down, and the money key only depends on them', async () => {
  const link = newLink();
  expect(linkText(link)).toMatch(/^[\w-]{22}$/);
  expect(linkBytes(linkText(link))).toEqual(link);
  expect(await claimSeed(link)).toEqual(await claimSeed(linkBytes(linkText(link))));
  for (const broken of ['', 'abc', linkText(link).slice(1), '%%%']) expect(() => linkBytes(broken)).toThrow(/does not open this letter/);
});

test('rounds and moments match', () => {
  expect(timeOf(1)).toBe(1_692_803_367_000);
  expect(roundAt(timeOf(ROUND))).toBe(ROUND);
  expect(roundAt(timeOf(ROUND) + 1)).toBe(ROUND + 1);
  expect(roundAt(0)).toBe(1);
});
