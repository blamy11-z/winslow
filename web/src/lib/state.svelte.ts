import { tick } from 'svelte';
import { desk } from './desk.svelte.ts';
import { dropDraft, packAdded } from './draft.ts';
import { go, route } from './router.svelte.ts';
import { short, usd } from './format.ts';
import { LetterError, trouble } from './errors.ts';
import { forgetOwn, heldLetters, keepOwn, owe, ownWallet } from './wallet.ts';
import { countLetters, explorer, findHeld, isBusy, myAddress, myBalance, openLetter, outsideOf, payFees, publicLetters, type Letter } from './letters.ts';

/** Ticks once a second, for everything that counts down. */
export const time = $state({ now: Date.now() });
setInterval(() => (time.now = Date.now()), 1000);

/** Whoever seals and pays here. `own` says that it is a wallet somebody connected. */
export const me = $state<{ address: string | null; balance: number | null; own: boolean }>({ address: myAddress(), balance: null, own: ownWallet() !== null });

/** The letters everyone can see, and how many letters there are in all. */
export const board = $state<{ letters: Letter[]; count: number; live: boolean; loading: boolean }>({ letters: [], count: 0, live: true, loading: true });

interface Said {
  text: string;
  to: string;
  from: string;
}

/** What open letters for everyone say, once somebody asked. */
class Read {
  said = $state<Record<number, Said>>({});
  #asked = new Set<number>();

  open(letter: Letter): void {
    if (!letter.everyone || this.said[letter.id] || this.#asked.has(letter.id)) return;
    this.#asked.add(letter.id);
    const { link } = letter.everyone;
    Promise.all([openLetter(letter, link), outsideOf(letter, link)]).then(
      ([{ text }, outside]) => (this.said[letter.id] = { text, ...outside }),
      () => this.#asked.delete(letter.id),
    );
  }
}
export const read = new Read();

/** The words stay while it fades out, so `on` says whether it is there. */
export const note = $state({ on: false, text: '', bad: false, link: '', page: '' });
let hide: ReturnType<typeof setTimeout>;
/** `page` is a letter to go to, for news that reaches someone on another page. */
export function say(text: string, { bad = false, hash = '', page = '' } = {}): void {
  Object.assign(note, { on: true, text, bad, page, link: hash ? explorer(hash) : '' });
  clearTimeout(hide);
  hide = setTimeout(() => (note.on = false), page ? 15_000 : bad ? 9000 : 6000);
}
export function complain(error: unknown): void {
  // What it has to wait for may be on another page, with a wallet that is still asking.
  const busy = error instanceof LetterError && error.code === 'Busy' ? desk.doing : undefined;
  const page = busy && !(route.page === 'l' && Number(route.arg) === busy.id) ? `l/${busy.id}/${busy.link}` : '';
  say(error instanceof Error ? error.message : 'Something went wrong. Please try again.', { bad: true, page });
}
/** Old news goes when something new begins. */
export const hush = (): void => void (note.on = false);

/** A snapshot that came with the site paints the page at once, the network then corrects it. */
export async function loadBoard(): Promise<void> {
  if (!board.letters.length) {
    const kept = await fetch(`${import.meta.env.BASE_URL}snapshot.json`).then((answer) => (answer.ok ? answer.json() : null)).catch(() => null);
    if (kept?.letters && !board.letters.length) {
      Object.assign(board, { letters: kept.letters, count: kept.count });
      read.said = { ...kept.said, ...read.said };
    }
  }
  try {
    Object.assign(board, await publicLetters(), { live: true });
  } catch {
    board.live = false;
    // One small question may still get through where the long one did not.
    void countLetters().then((count) => (board.count = count), () => {});
  }
  board.loading = false;
}

/** When the last letter was sent whose arrival nobody saw, because the page was closed. 0 if there is none. */
const lastHeld = () => heldLetters().at(-1)?.at ?? 0;
export const held = $state({ since: lastHeld() });

/** The network drops a call after 90 seconds. A letter that is not there by then was never sent. */
export const LOOK_FOR = 100_000;

/** Picks up a letter that was being sealed when the page was closed, so that its link is not lost. */
export async function pickUp(): Promise<void> {
  let missed = false;
  while (heldLetters().length) {
    // It is not lost while a tab is still at it. The wallet may be asking about its money right now.
    if (await isBusy()) {
      await new Promise((done) => setTimeout(done, 2000));
      continue;
    }
    const [found] = await findHeld().catch(() => []);
    held.since = lastHeld();
    if (!found) {
      if (!missed && held.since && Date.now() - held.since > LOOK_FOR) {
        missed = true;
        if (route.page === 'write') say('The letter you were sealing never reached the network. Your words are still here. Check the day, the money and anything you added, then seal it again.', { bad: true });
      }
      await new Promise((done) => setTimeout(done, 5000));
      continue;
    }
    dropDraft();
    const there = route.page === 'write';
    const onIt = route.page === 'l' && Number(route.arg) === found.id;
    const page = there ? '' : `l/${found.id}/${found.link}`;
    if (found.missing) {
      owe(found.id, found.missing);
      desk.news = { id: found.id, letter: undefined, paid: false };
      say(`The letter you were sealing arrived, but its ${usd(found.missing)} did not go in. ${there || onIt ? (found.opensAt > Date.now() ? 'You can put it in below.' : '') : 'You can put it in on its page.'}`.trim(), { bad: true, page });
    } else say('The letter you were sealing arrived. It is under Yours.', { page });
    if (there) go(`l/${found.id}/${found.link}`);
  }
  // Another tab may have been the one that was sealing, and is done.
  held.since = 0;
}

/** The most that fits into a letter at once, in cents. */
const LIMIT = 50_000;
/** What can be put in right now. The test wallet of this browser is filled up before anything is sent, a connected one is not. */
export const most = (): number => Math.min(LIMIT, (me.own ? me.balance : null) ?? LIMIT);
export const tooMuch = (): string => (most() < LIMIT ? `Your wallet has ${usd(most())}.` : `The most you can put in is ${usd(LIMIT)}.`);

let asked = 0;
let shown = 0;
export async function refreshMe(): Promise<void> {
  const turn = ++asked;
  const address = myAddress();
  // Never the sum of one wallet next to the name of another.
  if (address !== me.address) Object.assign(me, { address, balance: null });
  me.own = ownWallet() !== null;
  if (!address) return;
  const balance = await myBalance().catch(() => me.balance);
  // An older answer may come after a newer one.
  if (me.address !== address || turn < shown) return;
  shown = turn;
  me.balance = balance;
}
// Connected or disconnected in another tab.
addEventListener('storage', (event) => event.key === 'winslow.own' && void refreshMe());
// The money may have changed in another tab or in the wallet itself.
addEventListener('focus', () => void refreshMe());

/** A wallet that is being connected, and whether the browser turned out to have none. */
export const own = $state({ busy: false, missing: false });

async function connectOwn(): Promise<void> {
  if (own.busy) return;
  Object.assign(own, { busy: true, missing: false });
  try {
    const { connect } = await import('./varial.ts');
    const address = await connect();
    keepOwn(address);
    // Long before the first letter, so that the wallet has seen them by the time it is asked to sign.
    void payFees(address);
    await refreshMe();
    say(`Your wallet is connected.${me.balance === 0 ? ' It has no play money yet, you can add some.' : ''}`);
  } catch (error) {
    if (error instanceof LetterError && error.code === 'NoWallet') own.missing = true;
    else complain(error);
  }
  own.busy = false;
}

const AGAIN = 'winslow.connect';

/** Connects a wallet. If none was found before, the page is loaded again first: an extension gets into a page only while it loads, and one may have been added since. */
export async function joinOwn(hint: () => HTMLElement | undefined): Promise<void> {
  if (own.missing) {
    // The hint may have been asked for on another page. After the reload the page stands where it stands now.
    hint()?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    return reloadForOwn();
  }
  await connectOwn();
  if (!own.missing) return;
  // What to do next stands under the button, which may be the last thing a low window shows.
  await tick();
  hint()?.scrollIntoView({ block: 'nearest' });
}

/** Nothing may get lost on the way: no step that is going on, in any tab, and nothing of the letter that is being written. */
async function reloadForOwn(): Promise<void> {
  const busy = await isBusy();
  if (busy) return complain(trouble(busy));
  if (!(await packAdded())) return complain(trouble('Unsaved'));
  try {
    sessionStorage.setItem(AGAIN, String(scrollY));
  } catch {
    // Then the button has to be pressed once more after the reload.
  }
  location.reload();
}

/** After that reload: back to the same place, and the wallet is asked at once. */
export async function resumeOwn(): Promise<void> {
  let from: string | null = null;
  try {
    from = sessionStorage.getItem(AGAIN);
    sessionStorage.removeItem(AGAIN);
  } catch {
    // Nothing was kept then.
  }
  if (from === null) return;
  const back = () => scrollTo({ top: Number(from), behavior: 'instant' });
  await tick();
  back();
  const there = scrollY;
  await connectOwn();
  await tick();
  // The page is as long as it was only when it says again what it said before.
  if (Math.abs(scrollY - there) < 2) back();
}

/** Said once play money is in the connected wallet. It names the wallet, because another one may be connected by then. */
export const filled = (): string => `$500 of play money is in your wallet, ${short(me.address ?? '')}.`;

/** Stops waiting for the connected wallet, for whoever does not see its window. */
export const stopAsking = async (): Promise<void> => (await import('./varial.ts')).stopSigning();

export function leaveOwn(): void {
  forgetOwn();
  void stopAsking();
  void refreshMe();
  say(`Your wallet is disconnected.${me.address ? ' The test wallet of this browser takes over.' : ''}`);
  void import('./varial.ts').then(({ disconnect }) => disconnect());
}

/** Does one thing with the network and says how it went. */
export async function act(step: () => Promise<{ hash: string } | null | void>, done: string): Promise<boolean> {
  try {
    say(done, { hash: (await step())?.hash ?? '' });
    return true;
  } catch (error) {
    complain(error);
    return false;
  }
}
