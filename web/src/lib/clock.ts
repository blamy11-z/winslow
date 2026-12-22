// The public clock: drand's quicknet. Every three seconds a group of independent organizations signs the number of
// the current round. The signature of a round cannot be had before its second, and it is what opens a letter.

import type { ChainClient } from 'tlock-js';
import { trouble } from './errors.ts';

const INFO = {
  public_key: '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
  period: 3,
  genesis_time: 1_692_803_367,
  hash: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971',
  groupHash: 'f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e',
  schemeID: 'bls-unchained-g1-rfc9380',
  metadata: { beaconID: 'quicknet' },
} as const;

/** Public relays, asked one after the other. All of them have the same signatures. */
const RELAYS = ['https://api.drand.sh', 'https://drand.cloudflare.com', 'https://api2.drand.sh', 'https://api3.drand.sh'];

/** The first round that is signed at this moment or right after it. Milliseconds in, like everywhere in the site. */
export const roundAt = (ms: number): number => Math.max(1, Math.ceil((ms / 1000 - INFO.genesis_time) / INFO.period) + 1);
export const timeOf = (round: number): number => (INFO.genesis_time + (round - 1) * INFO.period) * 1000;

/** The signature of a round as 96 hexadecimal digits. Fails with `TooEarly` while it does not exist. */
export async function signatureOf(round: number): Promise<string> {
  const early = Date.now() < timeOf(round);
  for (const relay of RELAYS) {
    const answer = await fetch(`${relay}/${INFO.hash}/public/${round}`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!answer?.ok) {
      // A relay that is there and says no, before the time: the others will say the same.
      if (answer && early) throw trouble('TooEarly');
      continue;
    }
    const { signature } = (await answer.json().catch(() => ({}))) as { signature?: unknown };
    if (typeof signature === 'string' && /^[0-9a-f]{96}$/.test(signature)) return signature;
  }
  throw trouble(early ? 'TooEarly' : 'ClockSilent');
}

/** What tlock-js asks a drand client for, answered without the network. The library checks the signature itself. */
export function clockWith(signature?: string): ChainClient {
  const beacon = async (round: number) => {
    if (!signature) throw trouble('TooEarly');
    const bytes = Uint8Array.from(signature.match(/../g) ?? [], (pair) => parseInt(pair, 16));
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return { round, signature, randomness: Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('') };
  };
  return {
    options: { disableBeaconVerification: false, noCache: false, chainVerificationParams: { chainHash: INFO.hash, publicKey: INFO.public_key } },
    chain: () => ({ baseUrl: '', info: async () => INFO }),
    get: beacon,
    latest: () => beacon(0),
  } as unknown as ChainClient;
}
