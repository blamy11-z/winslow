// Everything the pages can do with letters on the Stellar test network.

import { Address, Keypair, TransactionBuilder, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk/base';
import { roundAt, signatureOf, timeOf } from './clock.ts';
import { LetterError, rule, trouble } from './errors.ts';
import { toCents, toUnits } from './money.ts';
import { NETWORK, VALID_FOR, ask, byKey, entries, fund, instanceOf, online, pause, send, stored, storedUnder, type Call, type Sent, type Signer } from './network.ts';
import { claimSeed, linkBytes, linkText, newLink, open, readOutside, seal, MAX_SEALED, type Content, type Outside } from './sealing.ts';
import { expect, heldLetters, holdLetter, keepLetter, keptLetter, letGo, nowPaying, openWallet, owe, ownWallet, settle, wallet } from './wallet.ts';

export interface Letter {
  id: number;
  from: string;
  /** The ledger whose history holds the sealed text. */
  ledger: number;
  sealedAt: number;
  opensAt: number;
  round: number;
  /** SHA-256 of the sealed text, as hexadecimal digits. */
  hash: string;
  /** For a letter everyone can read: its title, and the link that is otherwise secret. */
  everyone: { title: string; link: string } | null;
  /** Money inside, in cents. */
  amount: number;
  gifts: number;
  taken: boolean;
}

export interface Draft {
  content: Content;
  outside: Outside;
  /** When it opens, or a function that says so once everything else is ready, for letters that open very soon. */
  opensAt: number | (() => number);
  /** Money to put in right away, in cents. */
  gift: number;
  /** The title of a letter that everyone can read on its day. */
  title?: string | undefined;
  /** Signed by the test wallet of this browser even if another one is connected, for the minute on the first page. */
  here?: boolean;
}

const WELCOME_DOLLARS = 500;

const u32 = (value: number) => nativeToScVal(value, { type: 'u32' });
const u64 = (value: number) => nativeToScVal(BigInt(value), { type: 'u64' });
const i128 = (value: bigint) => nativeToScVal(value, { type: 'i128' });
const text = (value: string) => nativeToScVal(value, { type: 'string' });
const symbol = (value: string) => nativeToScVal(value, { type: 'symbol' });
const bytes = (value: Uint8Array) => nativeToScVal(value, { type: 'bytes' });
const list = (values: xdr.ScVal[]) => xdr.ScVal.scvVec(values);
const who = (value: string) => new Address(value).toScVal();

/** A contract struct is a map whose names are in alphabetical order. */
const struct = (fields: Record<string, xdr.ScVal>) =>
  xdr.ScVal.scvMap(Object.keys(fields).sort().map((name) => new xdr.ScMapEntry({ key: symbol(name), val: fields[name]! })));

const letters = (method: string, ...args: xdr.ScVal[]): Call => ({ contract: NETWORK.letters, method, args });
const dollars = (method: string, ...args: xdr.ScVal[]): Call => ({ contract: NETWORK.testDollar, method, args });

const hex = (value: Uint8Array) => Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('');
const digest = async (value: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(value)));

// ---- reading

interface Stored {
  from: string;
  ledger: number;
  sealed_at: bigint;
  hash: Uint8Array;
  sealing: { round: bigint; claim_key: Uint8Array; readers: ['Link'] | ['Everyone', { title: string; secret: Uint8Array }] };
  amount: bigint;
  gifts: number;
  taken: boolean;
}

function toLetter(id: number, kept: Stored): Letter {
  const { round, readers } = kept.sealing;
  return {
    id,
    from: kept.from,
    ledger: kept.ledger,
    sealedAt: Number(kept.sealed_at) * 1000,
    opensAt: timeOf(Number(round)),
    round: Number(round),
    hash: hex(kept.hash),
    everyone: readers[0] === 'Everyone' ? { title: readers[1].title, link: linkText(readers[1].secret) } : null,
    amount: toCents(kept.amount),
    gifts: kept.gifts,
    taken: kept.taken,
  };
}

const letterKey = (id: number) => storedUnder(NETWORK.letters, list([symbol('Letter'), u32(id)]));
const signatureKey = (round: number) => storedUnder(NETWORK.letters, list([symbol('Signature'), u64(round)]));

export async function readLetters(ids: number[]): Promise<Letter[]> {
  if (!ids.length) return [];
  const found = await entries(ids.map(letterKey));
  const letters = await Promise.all(
    ids.map(async (id, index) => {
      const kept = (stored(found[index]) as Stored | null) ?? (await archived<Stored>('letter', u32(id)));
      return kept ? [toLetter(id, kept)] : [];
    }),
  );
  return letters.flat();
}

/** An entry whose rent ran out is archived, and a plain read does not see it. A rehearsed call brings it back. */
const archived = async <T>(view: string, ...args: xdr.ScVal[]): Promise<T | null> =>
  (await ask(letters(view, ...args)).catch((error: unknown) => {
    if (error instanceof LetterError && error.code === 'Offline') throw error;
    return null;
  })) as T | null;

export async function readLetter(id: number): Promise<Letter> {
  if (!Number.isInteger(id) || id < 0 || id > 0xffff_ffff) throw rule(1);
  const [letter] = await readLetters([id]);
  // Asked once more in the open, this gives the reason: no such letter, or no connection.
  return letter ?? toLetter(id, (await ask(letters('letter', u32(id)))) as Stored);
}

export async function countLetters(): Promise<number> {
  const [contract] = await entries([instanceOf(NETWORK.letters)]);
  if (contract?.type !== 'contractData' || contract.contractData.val.type !== 'scvContractInstance') {
    // Archived, or gone: the test network is wiped a few times a year, and the contract with it.
    const count = await archived<number>('count');
    if (count === null) throw trouble('Missing');
    return count;
  }
  const count = contract.contractData.val.instance.storage?.find((entry) => entry.val.type === 'scvU32')?.val;
  return count?.type === 'scvU32' ? count.u32 : 0;
}

/** Letters that everyone can read, or will be able to, newest first. */
export async function publicLetters(): Promise<{ letters: Letter[]; count: number }> {
  const count = await countLetters();
  const all = await readLetters(Array.from({ length: count }, (_, id) => id));
  return { letters: all.filter((letter) => letter.everyone).reverse(), count };
}

const found = new Map<string, Uint8Array>();

/** The sealed text, looked up in the history of the ledger it was sent in and checked against its fingerprint. */
export async function sealedText(letter: Letter): Promise<Uint8Array> {
  const known = found.get(letter.hash);
  if (known) return known;
  let page: string | null = `${NETWORK.history}/ledgers/${letter.ledger}/transactions?limit=200&order=asc`;
  while (page) {
    const address: string = page;
    const answer: { _embedded: { records: { envelope_xdr: string }[] }; _links: { next: { href: string } } } = await online(async () => {
      const response = await fetch(address);
      if (response.status === 404) throw trouble('NotFound');
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    });
    const { records } = answer._embedded;
    for (const { envelope_xdr } of records) {
      for (const candidate of sealedIn(envelope_xdr)) {
        if (hex(await digest(candidate)) !== letter.hash) continue;
        found.set(letter.hash, candidate);
        return candidate;
      }
    }
    page = records.length === 200 ? answer._links.next.href : null;
  }
  throw trouble('NotFound');
}

/** What a transaction handed to our `seal`, if anything. */
export function sealedIn(envelope: string): Uint8Array[] {
  const parsed = TransactionBuilder.fromXDR(envelope, NETWORK.passphrase);
  const { operations } = 'innerTransaction' in parsed ? parsed.innerTransaction : parsed;
  return operations.flatMap((operation) => {
    if (operation.type !== 'invokeHostFunction' || operation.func.type !== 'hostFunctionTypeInvokeContract') return [];
    const last = operation.func.invokeContract.args.at(-1);
    return last?.type === 'scvBytes' ? [new Uint8Array(scValToNative(last) as Uint8Array)] : [];
  });
}

export const outsideOf = async (letter: Letter, link: string): Promise<Outside> => readOutside(await sealedText(letter), linkBytes(link));

/** Opens a letter whose day has come. The signature comes from the contract if someone brought it there, or from the clock. */
export async function openLetter(letter: Letter, link: string): Promise<Content> {
  if (Date.now() < letter.opensAt) throw trouble('TooEarly');
  const [sealed, signature] = await Promise.all([sealedText(letter), signatureFor(letter.round)]);
  return open(sealed, linkBytes(link), signature);
}

async function keptSignature(round: number): Promise<Uint8Array | null> {
  return (stored((await entries([signatureKey(round)]))[0]) as Uint8Array | null) ?? archived<Uint8Array>('signature', u64(round));
}

/** From the clock, or from the contract if the clock does not answer and someone has left it there. */
export async function signatureFor(round: number): Promise<string> {
  try {
    return await signatureOf(round);
  } catch (error) {
    const kept = await keptSignature(round).catch(() => null);
    if (!kept) throw error;
    const { compress } = await import('./curve.ts');
    return compress(kept);
  }
}

// ---- acting

const running = new Set<string>();

const LOCK = 'winslow';
/** Old browsers have no locks. There only this tab knows what it is doing. */
const locks = globalThis.navigator?.locks;

/** One step at a time in all tabs, so that a second tap cannot seal a second letter or pay for one twice. */
async function alone<T>(step: () => Promise<T>): Promise<T> {
  if (running.size) throw trouble('Busy');
  running.add('step');
  try {
    if (!locks) return await step();
    return await locks.request(LOCK, { ifAvailable: true }, (free) => {
      if (!free) throw trouble('Elsewhere');
      return step();
    });
  } finally {
    running.clear();
  }
}

/** Whether this tab or another one is in the middle of a step. */
export const isBusy = async (): Promise<false | 'Busy' | 'Elsewhere'> => (running.size ? 'Busy' : (await locks?.query())?.held?.some(({ name }) => name === LOCK) ? 'Elsewhere' : false);

/** The wallet of this browser, made when it is first needed. It can send whatever needs nobody else's signature. */
async function errand(): Promise<Signer> {
  const me = byKey(openWallet());
  await fund(me.address);
  return me;
}

/** The same wallet for whoever is about to spend. Play money goes in only when there is not enough, never when somebody takes money out of a letter. */
async function setUp(spend: number): Promise<Signer> {
  const me = await errand();
  if ((await balanceOf(me.address)) < spend) await send(me, mint(me.address));
  return me;
}

const mint = (to: string) => dollars('mint_test', who(to), i128(toUnits(WELCOME_DOLLARS * 100)));

const WALLET_CATCHES_UP = 6_000;
/** Gives a wallet that is new to the test network the lumens for its fees, like ours gets. If that fails now, it is tried again before a letter is sealed. */
export const payFees = (address: string): Promise<unknown> => fund(address).catch(() => false);

/** Whoever seals and pays: the wallet that is connected, or the one of this browser. */
async function payer(spend: number): Promise<Signer> {
  const own = ownWallet();
  if (!own) return setUp(spend);
  const { byVarial } = await import('./varial.ts');
  const me = await byVarial(own);
  // It usually has them since it was connected. If they came only now, the wallet's own server gets a moment to hear of them, or it may warn that the fee cannot be paid.
  if (await fund(own)) await pause(WALLET_CATCHES_UP);
  return me;
}

/** The same signer, and `asking` hears each time it is about to ask. A second try asks again. Once its wallet is disconnected it is not asked any more, and what it still signs is not sent. */
const heard = (me: Signer, asking: () => void): Signer => ({
  ...me,
  async sign(call) {
    const connected = () => {
      if (ownWallet() !== me.address) throw trouble('Gone');
    };
    connected();
    asking();
    try {
      return await me.sign(call);
    } finally {
      connected();
    }
  },
});

/** Puts play money into the connected wallet. */
export const topUp = (): Promise<Sent> =>
  alone(async () => {
    const own = ownWallet();
    if (!own) throw trouble('NoWallet');
    void payFees(own);
    return send(await errand(), mint(own));
  });

const balanceOf = async (address: string) => toCents((await ask(dollars('balance', who(address)))) as bigint);

export const myAddress = (): string | null => ownWallet() ?? wallet()?.publicKey() ?? null;
export async function myBalance(): Promise<number> {
  const me = myAddress();
  return me ? balanceOf(me) : 0;
}

export interface Sealed {
  id: number;
  link: string;
  hash: string;
  /** Why the money did not go in, if it did not. The letter is sealed all the same. */
  unpaid?: LetterError;
}

/** How many letters may be sealed while a wallet asks its owner, before it would have to ask again. */
const SPARE_NUMBERS = 12;

/** `confirm` and `confirmMoney` last until the owner of a connected wallet has said yes in it. */
export type Step = 'wallet' | 'locks' | 'confirm' | 'ledger' | 'confirmMoney' | 'money';

/** Longer than a call can live: the last ledger that may still take it has to close, too. */
const LAST_LEDGER = 10_000;

/** Puts money into a sealed letter in which there were `had` cents. `leaving` hears when it is on its way. */
async function put(me: Signer, id: number, cents: number, had: number, leaving: (dropped: number) => void): Promise<Sent> {
  const { owed = 0, without = 0 } = keptLetter(id) ?? {};
  try {
    const sent = await send(me, letters('give', u32(id), who(me.address), i128(toUnits(cents))), (dropped) => {
      expect(id, { cents, had, until: dropped + LAST_LEDGER });
      leaving(dropped);
    });
    owe(id, 0);
    return sent;
  } catch (error) {
    // After a lost answer it may be inside all the same. The page of the letter keeps looking.
    if (!(error instanceof LetterError && error.code === 'Lost')) owe(id, owed, without);
    throw error;
  }
}

/** Seals a letter and puts the money in. `step` hears what is going on, and which letter it is once that is known. */
export function sealLetter(draft: Draft, step: (now: Step, made?: Sealed) => void = () => {}): Promise<Sealed> {
  return alone(async () => {
    if (typeof draft.opensAt === 'number' && draft.opensAt <= Date.now()) throw rule(10);
    step('wallet');
    const asks = !draft.here && ownWallet() !== null;
    const me = await (asks ? payer(draft.gift) : setUp(draft.gift));
    if (draft.gift > (await balanceOf(me.address))) throw rule(34);
    step('locks');
    const link = newLink();
    const round = roundAt(typeof draft.opensAt === 'number' ? draft.opensAt : draft.opensAt());
    const sealed = await seal(draft.content, draft.outside, link, round);
    if (sealed.length > MAX_SEALED) throw rule(11);
    const claim = Keypair.fromRawEd25519Seed(Buffer_(await claimSeed(link)));
    if (!asks) step('ledger');
    const readers = draft.title ? list([symbol('Everyone'), struct({ title: text(draft.title), secret: bytes(link) })]) : list([symbol('Link')]);
    const sealing = struct({ round: u64(round), claim_key: bytes(claim.rawPublicKey()), readers });
    const print = hex(await digest(sealed));
    const after = await countLetters();
    const call = letters('seal', who(me.address), sealing, bytes(sealed));
    // While somebody reads what their wallet shows, others seal letters too, and this one gets a later number.
    if (asks) call.spare = Array.from({ length: SPARE_NUMBERS }, (_, more) => letterKey(after + more));
    const { hash, value } = await send(asks ? heard(me, () => step('confirm')) : me, call, (dropped) => {
      // Whoever thought it over for longer than the letter was to wait would be refused by the contract.
      if (timeOf(round) <= Date.now() + 5_000) throw trouble('SlowHand');
      step('ledger');
      holdLetter({ hash: print, link: linkText(link), ...draft.outside, writer: me.address, after, at: dropped - VALID_FOR * 1000, gift: draft.gift });
    }).catch((error: unknown) => {
      // Only after a lost answer may the letter still be there. `findHeld` looks for it later.
      if (!(error instanceof LetterError && error.code === 'Lost')) letGo(print);
      throw error;
    });
    const made: Sealed = { id: value as number, link: linkText(link), hash };
    keepLetter({ id: made.id, link: made.link, ...draft.outside, mine: true });
    if (draft.gift > 0) {
      step(asks ? 'ledger' : 'money', made);
      await put(asks ? heard(me, () => step('confirmMoney', made)) : me, made.id, draft.gift, 0, (dropped) => {
        step('money', made);
        nowPaying(print, dropped - VALID_FOR * 1000);
      }).catch((error: unknown) => {
        made.unpaid = error instanceof LetterError ? error : trouble('Unexpected');
      });
    }
    letGo(print);
    return made;
  });
}

/** A signed call is dropped by the network after 90 seconds. Past this, a letter that is not there never will be. */
const ON_ITS_WAY = 300_000;
/** Money that was sent can still arrive for this long after a letter. Only then is it known to be missing. */
const STILL_PAYING = 95_000;

export interface Arrived {
  id: number;
  link: string;
  opensAt: number;
  /** Money that was meant to be inside and is not, in cents. */
  missing: number;
}

/**
 * Looks for letters that were on their way when the page was closed, and puts those that arrived under Yours. A link
 * is only forgotten once every letter sealed since has been looked at; when the network does not answer, it stays.
 */
export async function findHeld(): Promise<Arrived[]> {
  const arrived: Arrived[] = [];
  for (const held of heldLetters()) {
    const late = Date.now() - held.at > ON_ITS_WAY;
    const count = await countLetters();
    const since = Array.from({ length: Math.max(0, count - held.after) }, (_, index) => held.after + index);
    const letter = (await readLetters(since)).find(({ hash, from }) => hash === held.hash && from === held.writer);
    if (letter) {
      keepLetter({ id: letter.id, link: held.link, to: held.to, from: held.from, mine: true });
      const missing = letter.amount || letter.taken ? 0 : (held.gift ?? 0);
      if (missing && held.paying && Date.now() - held.at < STILL_PAYING) continue;
      if (!missing) settle(letter);
      arrived.push({ id: letter.id, link: held.link, opensAt: letter.opensAt, missing });
    }
    if (letter || late) letGo(held.hash);
  }
  return arrived;
}

/** `step` hears when a connected wallet asks and when the money is on its way. `known` is what the person saw inside: if that is no longer true, nothing is sent. */
export const giveMoney = (id: number, cents: number, step: (now: 'confirmMoney' | 'money') => void = () => {}, known?: number): Promise<Sent> =>
  alone(async () => {
    const asks = ownWallet() !== null;
    const me = await payer(cents);
    const { amount } = await readLetter(id);
    // Whoever saw less inside than there is may be about to pay for the same thing twice.
    if (known !== undefined && amount !== known) throw trouble('Changed');
    return put(asks ? heard(me, () => step('confirmMoney')) : me, id, cents, amount, () => step('money'));
  });

/** Moves the money of an opened letter into the connected wallet, or into the one of this browser. */
export const takeMoney = (id: number, link: string): Promise<Sent> =>
  alone(async () => {
    const claim = Keypair.fromRawEd25519Seed(Buffer_(await claimSeed(linkBytes(link))));
    // Receiving needs no signature, so a connected wallet is not asked.
    const own = ownWallet();
    const me = await errand();
    const to = own ?? me.address;
    const number = new Uint8Array(4);
    new DataView(number.buffer).setUint32(0, id);
    const message = [new TextEncoder().encode('winslow take'), who(NETWORK.letters).toXdr(), number, who(to).toXdr()];
    const whole = Uint8Array.from(message.flatMap((piece) => [...piece]));
    return send(me, letters('take', u32(id), who(to), bytes(claim.sign(Buffer_(whole)))));
  });

/** Sends money that nobody took for a year back to the writer. */
export const giveBack = (id: number): Promise<Sent> => alone(async () => send(await errand(), letters('give_back', u32(id))));

/** Leaves the clock's signature in the contract, so the letter can be read without the clock from now on. */
export const keepSignature = (round: number): Promise<Sent | null> =>
  alone(async () => {
    if (await keptSignature(round)) return null;
    const signature = await signatureOf(round);
    const { expand } = await import('./curve.ts');
    return send(await errand(), letters('strike', u64(round), bytes(expand(signature))));
  });

export const isKept = async (round: number): Promise<boolean> => Boolean(await keptSignature(round));

export const explorer = (hash: string): string => `${NETWORK.explorer}/tx/${hash}`;

/** The SDK wants Node's Buffer where the rest of the web uses Uint8Array. */
const Buffer_ = (value: Uint8Array) => value as never;
