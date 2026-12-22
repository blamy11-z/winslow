// What an envelope is made of, decided by the letter's number: the paper, the cloth it is lined with, the seal and
// the format. The two lists have lengths that share no factor, so neighbours differ in both.
import { FAMILY, type Ink } from './art.ts';

export interface Stock {
  paper: string;
  /** What is written on the outside. */
  ink: string;
  lining: Ink;
  seal: string;
  /** Width over height. */
  ratio: number;
}

const [clay, slate, olive, honey, wine, stone, rust, sage] = FAMILY as [Ink, Ink, Ink, Ink, Ink, Ink, Ink, Ink];
const CREAM = '#fff8ec';
const DARK = '#2a211b';

const PAPERS: Omit<Stock, 'ratio'>[] = [
  { paper: '#9d4833', ink: CREAM, lining: slate, seal: '#f0dcc0' },
  { paper: '#f8f2e6', ink: DARK, lining: rust, seal: '#a2432c' },
  { paper: '#50646a', ink: CREAM, lining: honey, seal: '#e2b566' },
  { paper: '#e0c68f', ink: DARK, lining: wine, seal: '#7c3f49' },
  { paper: '#c3cfca', ink: DARK, lining: olive, seal: '#5a6234' },
  { paper: '#6f3c46', ink: CREAM, lining: sage, seal: '#edcdbd' },
  { paper: '#ecc9b6', ink: DARK, lining: clay, seal: '#8e3b2a' },
  { paper: '#5b6238', ink: CREAM, lining: rust, seal: '#ecdba8' },
  { paper: '#393531', ink: CREAM, lining: stone, seal: '#c98f4d' },
];
const RATIOS = [1.42, 2, 1.42, 1.12];

/** The envelope of the story on the first screen: slate, lined with honey. */
export const EMMA = 2;

export const stockOf = (id: number): Stock => {
  const number = Number.isInteger(id) ? Math.max(0, id) : 0;
  return { ...PAPERS[number % PAPERS.length]!, ratio: RATIOS[number % RATIOS.length]! };
};
