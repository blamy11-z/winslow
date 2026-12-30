// What this browser keeps: one test wallet, the address of a connected one, and the links of the letters it has seen.
// The key of the test wallet is a play key for the test network, so localStorage is enough. A connected wallet keeps its own.

import { Keypair, StrKey } from '@stellar/stellar-sdk/base';
import { trouble } from './errors.ts';

const WALLET = 'winslow.wallet';
const OWN = 'winslow.own';
const LETTERS = 'winslow.letters';
const HELD = 'winslow.held';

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

/** The address of the wallet somebody connected, if they did. */
export function ownWallet(): string | null {
  const address = saved(OWN);
  return address && StrKey.isValidEd25519PublicKey(address) ? address : null;
}

export const keepOwn = (address: string): void => save(OWN, address);

export function forgetOwn(): void {
  try {
    localStorage.removeItem(OWN);
  } catch {
    // Nothing was kept either.
  }
}

/** A letter this browser has written or opened. Without `link` it could not be read again. */
export interface Kept {
  id: number;
  link: string;
  to: string;
  from: string;
  mine: boolean;
  /** Opened in this browser. */
  read?: boolean;
  /** Money that was meant to be inside and did not go in, in cents. */
  owed?: number;
  /** What was inside when that was found out. If that much more is inside by now, it was paid after all, here or on another device. */
  without?: number;
  /** Money that has left and was not seen inside yet. */
  coming?: Coming;
}

export interface Coming {
  cents: number;
  /** What was inside before, and the moment after which it can no longer arrive. */
  had: number;
  until: number;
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

const note = (id: number, what: Partial<Kept>): void => save(LETTERS, JSON.stringify(keptLetters().map((kept) => (kept.id === id ? { ...kept, ...what } : kept))));
export const keptLetter = (id: number): Kept | undefined => keptLetters().find((kept) => kept.id === id);

export const markRead = (id: number): void => note(id, { read: true });
/** Remembers money that did not get into a letter, so that its page offers it again. With 0 nothing is owed or on its way. */
export const owe = (id: number, cents: number, had = 0): void => note(id, { owed: cents || undefined, without: (cents && had) || undefined, coming: undefined });
/** Remembers money that has just left. Every tab sees it, and a reload does not forget it, so nobody pays twice. */
export const expect = (id: number, coming: Coming): void => note(id, { owed: undefined, without: undefined, coming });

/** Compares a letter with the money that was on its way into it, or that is still missing. */
export function settle({ id, amount, taken }: { id: number; amount: number; taken: boolean }): void {
  const { coming, owed, without = 0 } = keptLetter(id) ?? {};
  if (owed && (taken || amount >= without + owed)) owe(id, 0);
  if (!coming) return;
  if (taken || amount >= coming.had + coming.cents) owe(id, 0);
  else if (Date.now() > coming.until) owe(id, coming.cents, coming.had);
}

/** A letter that is being sent. Its link exists nowhere else, so it is saved before the letter leaves. */
export interface Held {
  hash: string;
  link: string;
  to: string;
  from: string;
  /** The account that seals it. Anyone can copy the sealed bytes of a letter, but not seal them in this name. */
  writer: string;
  /** How many letters there were before it, so that it is found however many have come since. */
  after: number;
  /** When the 90 seconds began after which the network drops the last call for it. */
  at: number;
  /** The money that goes in once it is sealed, in cents, and whether that call has been sent. */
  gift?: number;
  paying?: boolean;
}

export function heldLetters(): Held[] {
  try {
    const list: unknown = JSON.parse(saved(HELD) ?? '[]');
    return Array.isArray(list) ? (list as Held[]) : [];
  } catch {
    return [];
  }
}

/** Sent a second time, it replaces the first. */
export const holdLetter = (letter: Held): void => save(HELD, JSON.stringify([...heldLetters().filter((held) => held.hash !== letter.hash), letter]));

/** It is sealed, and now its money is on the way. */
export const nowPaying = (hash: string, at: number): void => save(HELD, JSON.stringify(heldLetters().map((held) => (held.hash === hash ? { ...held, at, paying: true } : held))));

/** Forgets one letter on its way, and leaves the others alone. */
export const letGo = (hash: string): void => save(HELD, JSON.stringify(heldLetters().filter((held) => held.hash !== hash)));
