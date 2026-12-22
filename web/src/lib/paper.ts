// What an envelope is made of, decided by the letter's number: the paper, the cloth it is lined with and the wax.
import { FAMILY, type Ink } from './art.ts';

export interface Stock {
  paper: string;
  /** What is written on the outside. */
  ink: string;
  lining: Ink;
  seal: string;
}

const [clay, slate, olive, honey, wine, , rust, sage] = FAMILY as [Ink, Ink, Ink, Ink, Ink, Ink, Ink, Ink];
const CREAM = '#fff8ec';
const DARK = '#2a211b';

const STOCKS: Stock[] = [
  { paper: '#9d4833', ink: CREAM, lining: slate, seal: '#f0dcc0' },
  { paper: '#4f646a', ink: CREAM, lining: honey, seal: '#e2b566' },
  { paper: '#e2c98f', ink: DARK, lining: wine, seal: '#7c3f49' },
  { paper: '#5b6238', ink: CREAM, lining: rust, seal: '#ecdba8' },
  { paper: '#ecc9b6', ink: DARK, lining: clay, seal: '#8e3b2a' },
  { paper: '#6f3c46', ink: CREAM, lining: sage, seal: '#edcdbd' },
  { paper: '#c3cfca', ink: DARK, lining: olive, seal: '#5a6234' },
  { paper: '#f7f0e2', ink: DARK, lining: rust, seal: '#a2432c' },
  { paper: '#393531', ink: CREAM, lining: honey, seal: '#c98f4d' },
];

export const stockOf = (id: number): Stock => STOCKS[(Number.isInteger(id) ? Math.max(0, id) : 0) % STOCKS.length]!;
