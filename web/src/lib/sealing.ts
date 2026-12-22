// The two locks of a letter. Everything here happens in the browser; what leaves it is already sealed.
//
//   link   16 random bytes that only exist in the letter's link
//   time   32 random bytes, encrypted so that only the clock's signature for one round gives them back
//
// The key of the letter is made from both, so neither the link alone nor the clock alone opens it.

import { timelockDecrypt, timelockEncrypt, Buffer } from 'tlock-js';
import { clockWith } from './clock.ts';
import { trouble } from './errors.ts';

export interface Picture {
  type: string;
  bytes: Uint8Array;
}

/** What is inside. */
export interface Content {
  text: string;
  photo?: Picture | undefined;
  voice?: Picture | undefined;
}

/** What is written on the outside, readable with the link alone. */
export interface Outside {
  to: string;
  from: string;
}

const VERSION = 1;
/** Same as MAX_BYTES in contracts/letters/src/contract.rs. */
export const MAX_SEALED = 120_000;
/** Lengths are rounded up to this, so that the size of a letter says little about it. */
const GRAIN = 512;

const utf8 = new TextEncoder();
const text = new TextDecoder('utf-8', { fatal: true });
type Bytes = Uint8Array<ArrayBuffer>;

const random = (length: number): Bytes => crypto.getRandomValues(new Uint8Array(length));
export const newLink = (): Bytes => random(16);

export const linkText = (link: Uint8Array): string => btoa(String.fromCharCode(...link)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function linkBytes(written: string): Bytes {
  try {
    const plain = atob(written.replace(/-/g, '+').replace(/_/g, '/'));
    if (plain.length === 16) return Uint8Array.from(plain, (letter) => letter.charCodeAt(0));
  } catch {
    // Falls through: whatever it was, it is not a link of ours.
  }
  throw trouble('BadLink');
}

/** 32 bytes made from a secret, different for every purpose. */
async function derive(secret: Uint8Array, purpose: string): Promise<Bytes> {
  const base = await crypto.subtle.importKey('raw', new Uint8Array(secret), 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: utf8.encode('winslow letter 1'), info: utf8.encode(purpose) }, base, 256);
  return new Uint8Array(bits);
}

/** The seed of the key that may take the money. */
export const claimSeed = (link: Uint8Array) => derive(link, 'claim');

async function lock(key: Uint8Array, plain: Uint8Array): Promise<Bytes> {
  const iv = random(12);
  const aes = await crypto.subtle.importKey('raw', new Uint8Array(key), 'AES-GCM', false, ['encrypt']);
  return join([iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new Uint8Array(plain)))]);
}

async function unlock(key: Uint8Array, box: Uint8Array): Promise<Bytes> {
  const aes = await crypto.subtle.importKey('raw', new Uint8Array(key), 'AES-GCM', false, ['decrypt']);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(box.subarray(0, 12)) }, aes, new Uint8Array(box.subarray(12))));
  } catch {
    throw trouble('BadLink');
  }
}

function join(pieces: Uint8Array[]): Bytes {
  const whole = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of pieces) {
    whole.set(piece, at);
    at += piece.length;
  }
  return whole;
}

/** Pieces one after the other, each with its length in front. */
function pack(pieces: Uint8Array[]): Bytes {
  return join(pieces.flatMap((piece) => [new Uint8Array(new Uint32Array([piece.length]).buffer), piece]));
}

function unpack(whole: Uint8Array, count: number): Uint8Array[] {
  const view = new DataView(whole.buffer, whole.byteOffset, whole.byteLength);
  const pieces: Uint8Array[] = [];
  let at = 0;
  for (let index = 0; index < count; index++) {
    if (at + 4 > whole.length) throw trouble('Damaged');
    const length = view.getUint32(at, true);
    if (at + 4 + length > whole.length) throw trouble('Damaged');
    pieces.push(whole.subarray(at + 4, at + 4 + length));
    at += 4 + length;
  }
  return pieces;
}

/** Seals a letter for a round of the clock. The result is what the ledger keeps. */
export async function seal(content: Content, outside: Outside, link: Uint8Array, round: number): Promise<Bytes> {
  const time = random(32);
  const header = { text: content.text, photo: content.photo?.type, voice: content.voice?.type };
  const plain = pack([utf8.encode(JSON.stringify(header)), content.photo?.bytes ?? new Uint8Array(), content.voice?.bytes ?? new Uint8Array()]);
  const padded = new Uint8Array(Math.ceil(plain.length / GRAIN) * GRAIN);
  padded.set(plain);
  return join([
    Uint8Array.of(VERSION),
    pack([
      await lock(await derive(link, 'outside'), utf8.encode(JSON.stringify(outside).padEnd(192))),
      utf8.encode(await timelockEncrypt(round, Buffer.from(time), clockWith())),
      await lock(await derive(join([time, link]), 'letter'), padded),
    ]),
  ]);
}

function boxes(sealed: Uint8Array): Uint8Array[] {
  if (sealed[0] !== VERSION) throw trouble('Damaged');
  return unpack(sealed.subarray(1), 3);
}

/** Who it is for and who it is from. Needs only the link. */
export async function readOutside(sealed: Uint8Array, link: Uint8Array): Promise<Outside> {
  return JSON.parse(text.decode(await unlock(await derive(link, 'outside'), boxes(sealed)[0]!))) as Outside;
}

/** Opens a letter with the link and the clock's signature for its round. */
export async function open(sealed: Uint8Array, link: Uint8Array, signature: string): Promise<Content> {
  const [, late, letter] = boxes(sealed) as [Uint8Array, Uint8Array, Uint8Array];
  const time = await timelockDecrypt(text.decode(late), clockWith(signature)).catch(() => {
    throw trouble('TooEarly');
  });
  const plain = await unlock(await derive(join([new Uint8Array(time), link]), 'letter'), letter);
  const [first, photo, voice] = unpack(plain, 3) as [Uint8Array, Uint8Array, Uint8Array];
  const header = JSON.parse(text.decode(first)) as { text: string; photo?: string; voice?: string };
  return {
    text: header.text,
    photo: header.photo ? { type: header.photo, bytes: photo } : undefined,
    voice: header.voice ? { type: header.voice, bytes: voice } : undefined,
  };
}
