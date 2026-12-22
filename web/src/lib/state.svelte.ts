import { countLetters, explorer, myAddress, myBalance, openLetter, outsideOf, publicLetters, type Letter } from './letters.ts';

/** Ticks once a second, for everything that counts down. */
export const time = $state({ now: Date.now() });
setInterval(() => (time.now = Date.now()), 1000);

export const me = $state<{ address: string | null; balance: number | null }>({ address: myAddress(), balance: null });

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

export const note = $state({ text: '', bad: false, link: '' });
let hide: ReturnType<typeof setTimeout>;
export function say(text: string, { bad = false, hash = '' } = {}): void {
  Object.assign(note, { text, bad, link: hash ? explorer(hash) : '' });
  clearTimeout(hide);
  hide = setTimeout(() => (note.text = ''), bad ? 9000 : 6000);
}
export const complain = (error: unknown): void => say(error instanceof Error ? error.message : 'Something went wrong. Please try again.', { bad: true });

/** A snapshot that came with the site paints the page at once, the network then corrects it. */
export async function loadBoard(): Promise<void> {
  if (!board.letters.length) {
    const kept = await fetch('./snapshot.json').then((answer) => (answer.ok ? answer.json() : null)).catch(() => null);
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

export async function refreshMe(): Promise<void> {
  me.address = myAddress();
  if (me.address) me.balance = await myBalance().catch(() => me.balance);
}
