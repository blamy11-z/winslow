// The letter that is being sealed right now. It lives outside the page that shows it: whoever leaves that page and
// comes back finds the envelope where it was, and is taken to the letter and its link once it is sealed.
import type { Motion } from './motion.svelte.ts';

export interface Sealing {
  address: string;
  to: string;
  from: string;
  text: string;
  /** When it opens, or null for a letter that opens a minute after it is sealed. */
  opensAt: number | null;
  motion: Motion;
  step: 'wallet' | 'locks' | 'ledger' | 'money';
}

export const desk = $state<{ sealing: Sealing | undefined }>({ sealing: undefined });
