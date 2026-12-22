// What an envelope is sewn from, decided by the letter's number: the cloth, another one for the lining, and the wax.
import { FAMILY, type Ink } from './art.ts';

export interface Cloth {
  ink: Ink;
  lining: Ink;
  seal: string;
  /** Picks the folds. */
  seed: number;
}

/** For each color of the family: which one lines it, and the color of its seal. */
const PAIRS: [lining: number, seal: string][] = [
  [3, '#e9c98f'], // clay, honey inside
  [6, '#d98a5b'], // slate, rust
  [0, '#b0543c'], // olive, clay
  [4, '#7c3a45'], // honey, wine
  [7, '#e6c9a0'], // wine, sage
  [2, '#a8483a'], // stone, olive
  [1, '#f0dfc2'], // rust, slate
  [6, '#c9794a'], // sage, rust
];

export const clothOf = (id: number): Cloth => {
  const number = Number.isInteger(id) ? Math.max(0, id) : 0;
  const [lining, seal] = PAIRS[number % PAIRS.length]!;
  return { ink: FAMILY[number % FAMILY.length]!, lining: FAMILY[lining]!, seal, seed: number };
};
