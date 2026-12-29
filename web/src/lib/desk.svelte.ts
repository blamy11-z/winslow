// The letter that is being sealed right now. It lives outside the page that shows it: whoever leaves that page and
// comes back finds the envelope where it was, and is taken to the letter and its link once it is sealed.
import type { Step } from './letters.ts';
import type { Motion } from './motion.svelte.ts';

export interface Sealing {
  address: string;
  to: string;
  from: string;
  text: string;
  /** The day it opens, in words. */
  opens: string;
  /** What the connected wallet will be asked, or nothing if none is. */
  asks: '' | 'once' | 'twice';
  motion: Motion;
  step: Step;
}

export const desk = $state<{ sealing: Sealing | undefined }>({ sealing: undefined });
