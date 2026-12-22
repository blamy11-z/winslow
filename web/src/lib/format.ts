/** Cents to text: $60, $54.40. */
export const usd = (cents: number): string =>
  '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });

export const day = (ms: number): string => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
/** Without the year when it is this one: Dec 24, or Dec 24, 2027. */
export const shortDay = (ms: number): string => (new Date(ms).getFullYear() === new Date().getFullYear() ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : day(ms));
export const longDay = (ms: number): string => new Date(ms).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export const when = (ms: number): string => new Date(ms).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const count = (n: number, one: string, many = one + 's'): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

const DAY = 86_400_000;
const two = (n: number) => String(n).padStart(2, '0');

/** Time left as one big thing and the rest: "17 years" and "178 days", "12 days" and "04:09:30", or just "04:09:30". */
export function left(from: number, to: number): { big: string; rest: string } {
  const ms = Math.max(0, to - from);
  const days = Math.floor(ms / DAY);
  const seconds = Math.ceil((ms % DAY) / 1000);
  const time = `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  if (days >= 730) {
    // Counted on the calendar, so that a birthday is a whole number of years away.
    const start = new Date(from);
    const end = new Date(to);
    let years = end.getFullYear() - start.getFullYear();
    const last = new Date(start);
    last.setFullYear(start.getFullYear() + years);
    if (last > end) last.setFullYear(start.getFullYear() + --years);
    return { big: count(years, 'year'), rest: count(Math.floor((end.getTime() - last.getTime()) / DAY), 'day') };
  }
  if (days >= 1) return { big: count(days, 'day'), rest: time };
  if (seconds < 100) return { big: count(seconds, 'second'), rest: '' };
  return { big: time, rest: '' };
}
