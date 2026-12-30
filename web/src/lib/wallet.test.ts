import { beforeEach, expect as see, test, vi } from 'vitest';
import { expect, keepLetter, keptLetter, owe, settle } from './wallet.ts';

const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (name: string) => kept.get(name) ?? null, setItem: (name: string, value: string) => kept.set(name, value), removeItem: (name: string) => kept.delete(name) });
const money = () => ({ owed: keptLetter(7)?.owed, coming: keptLetter(7)?.coming });
const soon = () => Date.now() + 60_000;

beforeEach(() => {
  kept.clear();
  keepLetter({ id: 7, link: 'link', to: 'Emma', from: 'Dad', mine: true });
});

test('money that has left is not owed any more, and it is forgotten once it is inside', () => {
  owe(7, 5000);
  const coming = { cents: 5000, had: 2500, until: soon() };
  expect(7, coming);
  see(money()).toEqual({ owed: undefined, coming });
  settle({ id: 7, amount: 2500, taken: false });
  see(money().coming).toEqual(coming);
  settle({ id: 7, amount: 7500, taken: false });
  see(money()).toEqual({ owed: undefined, coming: undefined });
});

test('money that never arrived is offered again, but only once it can no longer arrive', () => {
  expect(7, { cents: 5000, had: 0, until: Date.now() - 1 });
  settle({ id: 7, amount: 0, taken: false });
  see(money()).toEqual({ owed: 5000, coming: undefined });
});

test('a letter whose money was taken out waits for nothing', () => {
  expect(7, { cents: 5000, had: 0, until: Date.now() - 1 });
  settle({ id: 7, amount: 0, taken: true });
  see(money()).toEqual({ owed: undefined, coming: undefined });
});

test('money that is missing is not asked for again once all of it is inside', () => {
  owe(7, 5000);
  settle({ id: 7, amount: 0, taken: false });
  see(money().owed).toBe(5000);
  // Somebody else's dollar is not our fifty.
  settle({ id: 7, amount: 100, taken: false });
  see(money().owed).toBe(5000);
  settle({ id: 7, amount: 5000, taken: false });
  see(money().owed).toBe(undefined);
});

test('missing money that was to go on top of other money is still missing while nothing is added', () => {
  expect(7, { cents: 5000, had: 2500, until: Date.now() - 1 });
  settle({ id: 7, amount: 2500, taken: false });
  settle({ id: 7, amount: 2500, taken: false });
  see(money().owed).toBe(5000);
  settle({ id: 7, amount: 7500, taken: false });
  see(money().owed).toBe(undefined);
});

test('one letter does not touch another', () => {
  keepLetter({ id: 8, link: 'other', to: 'Sam', from: 'Dad', mine: true });
  owe(8, 1000);
  expect(7, { cents: 5000, had: 0, until: soon() });
  see(keptLetter(8)?.owed).toBe(1000);
  settle({ id: 8, amount: 9000, taken: false });
  see(keptLetter(8)?.owed).toBe(undefined);
  see(money().coming?.cents).toBe(5000);
});
