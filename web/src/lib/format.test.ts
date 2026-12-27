import { expect, test } from 'vitest';
import { hoursLeft, left } from './format.ts';

const at = (text: string) => new Date(text).getTime();

test('time left is said the way people say it', () => {
  expect(left(at('2026-12-22T12:00'), at('2044-12-22T12:00'))).toEqual({ big: '18 years', rest: '' });
  expect(left(at('2026-12-22T13:30'), at('2044-12-22T09:00'))).toEqual({ big: '18 years', rest: '' });
  expect(left(at('2026-12-22T12:00'), at('2030-01-01T12:00'))).toEqual({ big: '3 years', rest: '10 days' });
  expect(left(at('2026-12-27T16:00'), at('2044-12-22T09:00'))).toEqual({ big: '17 years', rest: '360 days' });
  expect(hoursLeft(at('2026-12-27T16:00'), at('2044-12-22T09:00'))).toBe('17:00:00');
  expect(left(at('2026-12-27T08:59:58'), at('2044-12-22T09:00'))).toEqual({ big: '17 years', rest: '361 days' });
  expect(hoursLeft(at('2026-12-27T08:59:58'), at('2044-12-22T09:00'))).toBe('00:00:02');
  expect(left(0, 12 * 86_400_000 + 3_723_000)).toEqual({ big: '12 days', rest: '01:02:03' });
  expect(left(0, 7_200_000)).toEqual({ big: '02:00:00', rest: '' });
  expect(left(0, 1_000)).toEqual({ big: '1 second', rest: '' });
  expect(left(5, 0)).toEqual({ big: '0 seconds', rest: '' });
});
