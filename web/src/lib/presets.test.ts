import { expect, test } from 'vitest';
import { MOMENTS, REASONS, forField, momentOf } from './presets.ts';

const now = new Date(2026, 11, 22, 18, 5).getTime();
const at = (choice: string) => new Date(MOMENTS.find((moment) => moment.choice === choice)!.at(now));

test('offers moments that lie ahead', () => {
  expect(at('minute').getTime() - now).toBe(60_000);
  expect(at('newyear')).toEqual(new Date(2027, 0, 1));
  expect(at('year')).toEqual(new Date(2027, 11, 22, 9));
  expect(at('ten')).toEqual(new Date(2036, 11, 22, 9));
});

test('every reason on the home page has its own future', () => {
  for (const reason of REASONS) expect(momentOf(reason, now)).toBeGreaterThan(now);
  expect(new Date(momentOf(REASONS[0]!, now)).getFullYear()).toBe(2044);
});

test('fills a date and time field in local time', () => {
  expect(forField(new Date(2031, 5, 1, 9, 7).getTime())).toBe('2031-06-01T09:07');
});
