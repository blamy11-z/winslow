// Moments a letter can wait for, and the reasons to write one that the home page offers.

export type Choice = 'minute' | 'newyear' | 'year' | 'ten' | 'own';

const later = (now: number, years: number): number => {
  const day = new Date(now);
  day.setFullYear(day.getFullYear() + years);
  day.setHours(9, 0, 0, 0);
  return day.getTime();
};

export const MOMENTS: { choice: Exclude<Choice, 'own'>; label: string; at: (now: number) => number }[] = [
  { choice: 'minute', label: 'In one minute', at: (now) => now + 60_000 },
  { choice: 'newyear', label: 'New Year’s Day', at: (now) => new Date(new Date(now).getFullYear() + 1, 0, 1).getTime() },
  { choice: 'year', label: 'In a year', at: (now) => later(now, 1) },
  { choice: 'ten', label: 'In 10 years', at: (now) => later(now, 10) },
];

/** What a date and time field holds for a moment, in the time of this device. */
export const forField = (ms: number): string => {
  const two = (n: number) => String(n).padStart(2, '0');
  const at = new Date(ms);
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}T${two(at.getHours())}:${two(at.getMinutes())}`;
};

export interface Reason {
  key: string;
  words: string;
  to: string;
  years?: number;
  choice?: Choice;
  gift?: number;
  title?: string;
}

export const REASONS: Reason[] = [
  { key: 'eighteen', words: 'Her 18th birthday', to: '', years: 18 },
  { key: 'myself', words: 'Me, a year from now', to: 'Me', choice: 'year' },
  { key: 'college', words: 'Fifty dollars for college', to: '', years: 12, gift: 50 },
  { key: 'call', words: 'A bet I will win', to: 'Everyone', years: 3, title: 'I called it' },
  { key: 'anniversary', words: 'Our tenth anniversary', to: '', choice: 'ten' },
];

export const momentOf = (reason: Reason, now: number): number =>
  reason.years ? later(now, reason.years) : MOMENTS.find((moment) => moment.choice === reason.choice)!.at(now);
