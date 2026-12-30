// The day a letter opens, in the parts a person picks one by one, in the time of this device.
import { forField } from './presets.ts';

export interface Moment {
  year: number;
  /** 1 is January. */
  month: number;
  day: number;
  /** 0 to 23. */
  hour: number;
  minute: number;
}

/** A moment as the form keeps it, 2031-06-01T09:07, and back. */
export const read = (field: string): Moment => {
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0] = field.split(/\D/).map(Number);
  return { year, month, day, hour, minute };
};
export const write = ({ year, month, day, hour, minute }: Moment): string => {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${String(year).padStart(4, '0')}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}`;
};
export const msOf = (at: Moment): number => new Date(at.year, at.month - 1, at.day, at.hour, at.minute).getTime();

export const daysIn = (year: number, month: number): number => new Date(year, month, 0).getDate();
/** How many places stay empty before the 1st in a week that starts on Sunday. */
export const blanks = (year: number, month: number): number => new Date(year, month - 1, 1).getDay();

/** The last moment a letter can wait for. The contract counts a hundred years of 365 days, and one day is kept back for the sealing. */
export const lastDay = (now: number): Moment => read(forField(now + (100 * 365 - 1) * 86_400_000));

// Sealing takes a while, so what is picked has to be a little ahead.
const AHEAD = 120_000;

/** Whether there is a moment left in this day, and it is not too far away. The last one that `fit` gives is five to midnight. */
export const isOpen = (year: number, month: number, day: number, now: number): boolean =>
  msOf({ year, month, day, hour: 23, minute: 55 }) > now + AHEAD && msOf({ year, month, day, hour: 0, minute: 0 }) <= msOf({ ...lastDay(now), hour: 0, minute: 0 });

/** The nearest moment that can be picked. A time of today that is over becomes the next full hour, or the next five minutes late at night. */
export function fit(at: Moment, now: number): Moment {
  const last = lastDay(now);
  if (msOf(at) > msOf(last)) return { ...at, year: last.year, month: last.month, day: last.day, ...(at.hour * 60 + at.minute > last.hour * 60 + last.minute ? { hour: last.hour, minute: last.minute } : {}) };
  if (msOf(at) > now) return at;
  const next = (minutes: number) => {
    const to = new Date(now + AHEAD);
    to.setMinutes((Math.floor(to.getMinutes() / minutes) + 1) * minutes, 0, 0);
    return to;
  };
  const hour = next(60);
  return read(forField((hour.getDate() === new Date(now).getDate() ? hour : next(5)).getTime()));
}

/** What was picked by hand: a day of the month and a time. */
export type Wish = Pick<Moment, 'day' | 'hour' | 'minute'>;

/** So many months on or back. The 31st becomes the 28th in February and is the 31st again in March, and a time that is over today comes back tomorrow. */
export function step(at: Moment, months: number, wish: Wish, now: number): Moment {
  const count = at.year * 12 + at.month - 1 + months;
  const year = Math.floor(count / 12);
  const month = (count % 12) + 1;
  return fit({ ...wish, year, month, day: Math.min(wish.day, daysIn(year, month)) }, now);
}

/** So many days on or back. */
export function walk(at: Moment, days: number, wish: Wish, now: number): Moment {
  const to = new Date(at.year, at.month - 1, at.day + days);
  return fit({ ...wish, year: to.getFullYear(), month: to.getMonth() + 1, day: to.getDate() }, now);
}

/** An hour as it is written on a clock with two halves, and back. Whoever types 18 means six in the evening. */
export const onClock = (hour: number): number => hour % 12 || 12;
export const ofClock = (typed: number, evening: boolean): number => (typed > 12 || typed === 0 ? typed : (typed % 12) + (evening ? 12 : 0));
