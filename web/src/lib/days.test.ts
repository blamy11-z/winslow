import { expect, test } from 'vitest';
import { blanks, daysIn, fit, isOpen, lastDay, msOf, ofClock, onClock, read, step, walk, write } from './days.ts';

const now = new Date(2026, 11, 30, 20, 58).getTime();
const at = (field: string) => read(field);

test('reads and writes what the form keeps', () => {
  for (const field of ['2027-01-01T00:00', '2031-06-01T09:07', '2126-12-29T23:59']) expect(write(read(field))).toBe(field);
});

test('knows the shape of a month', () => {
  expect([daysIn(2027, 2), daysIn(2028, 2), daysIn(2100, 2), daysIn(2027, 12)]).toEqual([28, 29, 28, 31]);
  expect([blanks(2027, 1), blanks(2026, 11), blanks(2027, 5)]).toEqual([5, 0, 6]);
});

test('goes through months and years without losing the day', () => {
  const january = at('2027-01-31T09:00');
  const february = step(january, 1, january, now);
  expect(write(february)).toBe('2027-02-28T09:00');
  expect(write(step(february, 1, january, now))).toBe('2027-03-31T09:00');
  expect(write(step(january, 18 * 12, january, now))).toBe('2045-01-31T09:00');
  const fifth = at('2027-12-05T09:00');
  expect(write(step(fifth, 1, fifth, now))).toBe('2028-01-05T09:00');
  expect(write(step(at('2028-01-05T09:00'), -1, fifth, now))).toBe('2027-12-05T09:00');
  expect(write(walk(at('2027-12-31T09:00'), 1, fifth, now))).toBe('2028-01-01T09:00');
  expect(write(walk(at('2028-03-01T09:00'), -1, fifth, now))).toBe('2028-02-29T09:00');
});

test('comes back to what was picked after a look at this month', () => {
  const picked = at('2027-01-14T09:00');
  const back = step(picked, -1, picked, now);
  expect(write(back)).toBe('2026-12-30T22:00');
  expect(write(step(back, 1, picked, now))).toBe('2027-01-14T09:00');
});

test('never lands in the past', () => {
  expect(write(fit(at('2026-12-30T23:30'), now))).toBe('2026-12-30T23:30');
  expect(write(fit(at('2026-12-30T09:00'), new Date(2026, 11, 30, 23, 31).getTime()))).toBe('2026-12-30T23:35');
  expect(write(fit(at('2026-12-30T09:00'), new Date(2026, 11, 30, 23, 59).getTime()))).toBe('2026-12-31T00:05');
  for (let minute = 0; minute < 1440; minute++) {
    const then = new Date(2026, 11, 30, 0, minute).getTime();
    expect(msOf(fit(at('2026-12-30T00:00'), then)) - then).toBeGreaterThan(60_000);
  }
});

test('never goes further than the contract does', () => {
  const HUNDRED = 100 * 365 * 86_400_000;
  expect(write(fit(at('2150-05-05T23:00'), now)).slice(0, 10)).toBe('2126-12-05');
  // From any day, and at any hour of the last one.
  for (let day = 0; day < 1600; day++) {
    const then = now + day * 86_400_000;
    for (const hour of [0, 23]) expect(msOf(fit({ ...lastDay(then), hour, minute: 59 }, then)) - then).toBeLessThan(HUNDRED);
  }
});

test('offers today and what comes after it', () => {
  expect([isOpen(2026, 12, 29, now), isOpen(2026, 12, 30, now), isOpen(2027, 1, 1, now), isOpen(2126, 12, 5, now), isOpen(2126, 12, 6, now)]).toEqual([false, true, true, true, false]);
});

test('closes a day when there is no time left in it', () => {
  const late = (minute: number, second = 0) => new Date(2026, 11, 30, 23, minute, second).getTime();
  expect([isOpen(2026, 12, 30, late(52, 59)), isOpen(2026, 12, 30, late(53)), isOpen(2026, 12, 31, late(59))]).toEqual([true, false, true]);
  // An open day never turns into the next one.
  for (let minute = 0; minute < 1440; minute++) {
    const then = new Date(2026, 11, 30, 0, minute, 30).getTime();
    if (isOpen(2026, 12, 30, then)) expect(fit(at('2026-12-30T00:00'), then).day).toBe(30);
  }
});

test('reads an hour the way it was meant', () => {
  expect([0, 9, 12, 18, 23].map(onClock)).toEqual([12, 9, 12, 6, 11]);
  expect([ofClock(12, false), ofClock(12, true), ofClock(9, false), ofClock(9, true), ofClock(18, false), ofClock(0, true)]).toEqual([0, 12, 9, 21, 18, 0]);
});
