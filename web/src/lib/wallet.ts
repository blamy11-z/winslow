// What this browser keeps: one wallet and the links of the letters it has seen.
// The wallet is a play key for the test network, so localStorage is enough.

import { Keypair } from '@stellar/stellar-sdk/base';
import { trouble } from './errors.ts';

const WALLET = 'winslow.wallet';
const LETTERS = 'winslow.letters';

function saved(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

function save(name: string, value: string): void {
  try {
    localStorage.setItem(name, value);
  } catch {
    throw trouble('NoStorage');
  }
}

function keypair(secret: string | null): Keypair | null {
  try {
    return secret ? Keypair.fromSecret(secret.trim()) : null;
  } catch {
    return null;
  }
}

export const wallet = (): Keypair | null => keypair(saved(WALLET));

export function openWallet(): Keypair {
  const existing = wallet();
  if (existing) return existing;
  const fresh = Keypair.random();
  save(WALLET, fresh.secret());
  return fresh;
}

/** A letter this browser has written or opened. Without `link` it could not be read again. */
export interface Kept {
  id: number;
  link: string;
  to: string;
  from: string;
  mine: boolean;
}

export function keptLetters(): Kept[] {
  try {
    const list: unknown = JSON.parse(saved(LETTERS) ?? '[]');
    return Array.isArray(list) ? (list as Kept[]) : [];
  } catch {
    return [];
  }
}

/** Newest first. A letter that is already there keeps its place and whose it is. */
export function keepLetter(letter: Kept): void {
  const list = keptLetters();
  if (list.some((kept) => kept.id === letter.id)) return;
  save(LETTERS, JSON.stringify([letter, ...list]));
}

export function forgetLetter(id: number): void {
  save(LETTERS, JSON.stringify(keptLetters().filter((kept) => kept.id !== id)));
}
