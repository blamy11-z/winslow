// The letter that is being sealed right now, and whatever else is being done to one. It lives outside the pages that
// show it: whoever leaves and comes back finds the envelope where it was, and is taken to the letter and its link once
// it is sealed. Money that a wallet is still asking about is not offered a second time either.
import type { Letter, Step } from './letters.ts';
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

/** One thing that is being done to a letter that is already sealed. */
export interface Doing {
  id: number;
  link: string;
  name: 'money' | 'confirmMoney' | 'fill' | 'take' | 'keep' | 'back';
  /** What is being put in. */
  cents: number;
}

/** How that ended. `letter` is missing if the network did not answer afterwards. */
export interface News {
  id: number;
  letter: Letter | undefined;
  paid: boolean;
}

export const desk = $state<{ sealing: Sealing | undefined; doing: Doing | undefined; news: News | undefined }>({ sealing: undefined, doing: undefined, news: undefined });
