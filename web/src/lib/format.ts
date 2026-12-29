/** Cents to text: $60, $54.40. */
export const usd = (cents: number): string =>
  '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });

export const day = (ms: number): string => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
/** Without the year when it is this one: Dec 24, or Dec 24, 2027. */
export const shortDay = (ms: number): string => (new Date(ms).getFullYear() === new Date().getFullYear() ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : day(ms));
/** For the narrowest places: Dec 24, or Dec 2027. */
export const month = (ms: number): string => (new Date(ms).getFullYear() === new Date().getFullYear() ? shortDay(ms) : new Date(ms).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));
export const longDay = (ms: number): string => new Date(ms).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export const when = (ms: number): string => new Date(ms).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const count = (n: number, one: string, many = one + 's'): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

const DAY = 86_400_000;
const two = (n: number) => String(n).padStart(2, '0');

const secondOfDay = (ms: number): number => {
  const at = new Date(ms);
  return at.getHours() * 3600 + at.getMinutes() * 60 + at.getSeconds();
};

/** What is left beside the whole days of a long wait: together with `left` it is a countdown to the second. */
export function hoursLeft(from: number, to: number): string {
  const seconds = (secondOfDay(to) - secondOfDay(from) + 86_400) % 86_400;
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

/** Time left as one big thing and the rest: "17 years" and "178 days", "12 days" and "04:09:30", or just "04:09:30". */
export function left(from: number, to: number): { big: string; rest: string } {
  const ms = Math.max(0, to - from);
  const days = Math.floor(ms / DAY);
  const seconds = Math.ceil((ms % DAY) / 1000);
  const time = `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  if (days >= 730) {
    // Counted in whole days on the calendar, so that a birthday is a whole number of years away at any hour of the day.
    const start = new Date(new Date(from).setHours(0, 0, 0, 0));
    const end = new Date(new Date(to).setHours(0, 0, 0, 0));
    let years = end.getFullYear() - start.getFullYear();
    const last = new Date(start);
    last.setFullYear(start.getFullYear() + years);
    if (last > end) last.setFullYear(start.getFullYear() + --years);
    let more = Math.round((end.getTime() - last.getTime()) / DAY);
    // The last day only counts when all of it is left.
    if (more && secondOfDay(to) < secondOfDay(from)) more--;
    return { big: count(years, 'year'), rest: more ? count(more, 'day') : '' };
  }
  if (days >= 1) return { big: count(days, 'day'), rest: time };
  if (seconds < 100) return { big: count(seconds, 'second'), rest: '' };
  return { big: time, rest: '' };
}

/** The two ends of an address, which is how wallets show it. */
export const short = (address: string): string => `${address.slice(0, 4)}…${address.slice(-4)}`;
