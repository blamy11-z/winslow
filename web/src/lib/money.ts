// The contract counts in the token's smallest unit, seven digits after the point.
// The pages count in whole cents. Rounding is always down, so a page can never
// promise a cent that the contract would not pay.

import { LetterError } from './errors.ts';

const UNITS_PER_CENT = 100_000n;

export function toCents(units: bigint): number {
  return Number(units / UNITS_PER_CENT);
}

export function toUnits(cents: number): bigint {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new LetterError('Enter an amount in dollars and cents.', 'BadAmount');
  }
  return BigInt(cents) * UNITS_PER_CENT;
}
