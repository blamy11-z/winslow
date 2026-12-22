// What an envelope is made of, decided by the letter's number: the paper, what is written on it and the lining.
export interface Stock {
  paper: string;
  ink: string;
  lining: string;
}

/** The one color that is the same on every letter. */
export const WAX = '#b4502f';

const DARK = '#2a211b';
const LIGHT = '#f6f1e7';

const STOCKS: Stock[] = [
  { paper: '#d8ccb8', ink: DARK, lining: '#9d8c74' },
  { paper: '#efe8da', ink: DARK, lining: '#cdbfa9' },
  { paper: '#c3b49c', ink: DARK, lining: '#efe8da' },
  { paper: '#efe8da', ink: DARK, lining: '#b9a98f' },
  { paper: '#d8ccb8', ink: DARK, lining: '#f4eee2' },
  { paper: '#faf7f0', ink: DARK, lining: '#cdbfa9' },
  { paper: '#c3b49c', ink: DARK, lining: '#8d7a63' },
  { paper: '#2e2925', ink: LIGHT, lining: '#c3b49c' },
  { paper: '#faf7f0', ink: DARK, lining: '#cdbfa9' },
];

export const stockOf = (id: number): Stock => STOCKS[(Number.isInteger(id) ? Math.max(0, id) : 0) % STOCKS.length]!;
