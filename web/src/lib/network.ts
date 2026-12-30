// Talking to Stellar: reading stored entries, asking a contract a question, and
// getting a signed call accepted. Knows nothing about letters.

import { Account, Address, Contract, Keypair, TransactionBuilder, scValToNative, xdr, type Transaction } from '@stellar/stellar-sdk/base';
import { Api, Server, assembleTransaction } from '@stellar/stellar-sdk/rpc';
import { refusal, trouble } from './errors.ts';

/** The same addresses as in deployment.json; a test compares the two. */
export const NETWORK = {
  passphrase: 'Test SDF Network ; September 2015',
  rpc: 'https://soroban-testnet.stellar.org',
  friendbot: 'https://friendbot.stellar.org',
  explorer: 'https://stellar.expert/explorer/testnet',
  /** Answers what happened in a ledger long after the nodes above have forgotten it. */
  history: 'https://horizon-testnet.stellar.org',
  // Another copy of the contract can be tried without touching the code.
  letters: (import.meta.env.VITE_LETTERS as string | undefined) || 'CBOD4ZR63YXXM7NM5476C6PXVWUMAIBWJZVLREYX5WQR6UQHUNUV4CWS',
  testDollar: 'CBPPP23ZJL627WWUOWSWBCACVQA6BCJ5XPFHY2LKA2DOX4BVWPCECDMN',
} as const;

const server = new Server(NETWORK.rpc, { timeout: 15_000 });

/** Offered on top of the fixed cost of a call, in the smallest unit, so that a busy minute does not leave us behind. */
const TIP = '100000';
/**
 * What each spare entry of a call adds to it: a longer list to go through, and an entry that somebody else has filled by
 * then counts as written once more. All of it costs a hundredth of an XLM at most, and the network gives back what is left.
 */
const SPARE = { instructions: 60_000, writeBytes: 1_000, fee: 50_000n };
/** Seconds a call signed here may wait before the network must drop it. */
export const VALID_FOR = 90;
/** Most entries the network returns at once. */
const PAGE = 200;
/** Reads need a sender, but not one that exists. */
const NOBODY = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

export interface Call {
  contract: string;
  method: string;
  args: xdr.ScVal[];
  /** Entries it may touch instead, if somebody else's call gets in before it. */
  spare?: xdr.LedgerKey[];
}

/** Whoever signs a call: the key this browser keeps, or a wallet that asks its owner first. */
export interface Signer {
  address: string;
  /** Seconds from now until the network must drop the call. A person needs more of them than a program. */
  validFor: number;
  tries: number;
  sign(call: Transaction): Transaction | Promise<Transaction>;
}

export const byKey = (key: Keypair): Signer => ({
  address: key.publicKey(),
  validFor: VALID_FOR,
  tries: 5,
  sign(call) {
    call.sign(key);
    return call;
  },
});

export interface Sent {
  hash: string;
  /** What the contract returned, as plain JavaScript values. */
  value: unknown;
}

export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Runs one request, once more if it got lost. Whatever is wrong then, the person can only try later. */
export async function online<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch {
    await pause(700);
    return request().catch(() => {
      throw trouble('Offline');
    });
  }
}

/** Where a contract keeps the value it stored under `key`. */
export function storedUnder(contract: string, key: xdr.ScVal): xdr.LedgerKey {
  return xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(contract).toScAddress(),
      key,
      durability: xdr.ContractDataDurability.persistent,
    }),
  );
}

/** Where the contract itself is kept, together with its few shared values. */
export const instanceOf = (contract: string): xdr.LedgerKey => new Contract(contract).getFootprint();

/** Reads entries in the order of `keys`, `null` for those that do not exist. */
export async function entries(keys: xdr.LedgerKey[]): Promise<(xdr.LedgerEntryData | null)[]> {
  const pages: xdr.LedgerKey[][] = [];
  for (let from = 0; from < keys.length; from += PAGE) pages.push(keys.slice(from, from + PAGE));
  const answers = await Promise.all(pages.map((page) => online(() => server.getLedgerEntries(...page))));
  const byKey = new Map(answers.flatMap((answer) => answer.entries.map((entry) => [entry.key.toXdr('base64'), entry.val])));
  return keys.map((key) => byKey.get(key.toXdr('base64')) ?? null);
}

/** The stored value inside a contract's entry. */
export function stored(entry: xdr.LedgerEntryData | null | undefined): unknown {
  return entry?.type === 'contractData' ? scValToNative(entry.contractData.val) : null;
}

/** The account's next free number for a call, or `null` if there is no such account. */
export async function accountNumber(address: string): Promise<string | null> {
  const key = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(address).xdrPublicKey() }));
  const entry = (await entries([key]))[0];
  return entry?.type === 'account' ? entry.account.seqNum.toString() : null;
}

function draft(sender: Account, { contract, method, args }: Call, validFor = VALID_FOR) {
  const builder = new TransactionBuilder(sender, { fee: TIP, networkPassphrase: NETWORK.passphrase }).setTimeout(validFor);
  return builder.addOperation(new Contract(contract).call(method, ...args)).build();
}

/** Tries a call without sending it. Throws the contract's reason if it would be refused. */
async function rehearse(call: ReturnType<typeof draft>): Promise<Api.SimulateTransactionSuccessResponse> {
  const outcome = await online(() => server.simulateTransaction(call));
  if (Api.isSimulationError(outcome)) throw refusal(outcome.error);
  return outcome;
}

/** Names the spare entries next to those the rehearsal found, so that the call still fits if it is not the next one. */
function withSpare(rehearsed: Api.SimulateTransactionSuccessResponse, spare: xdr.LedgerKey[]): Api.SimulateTransactionSuccessResponse {
  const named = new Set([...rehearsed.transactionData.getReadOnly(), ...rehearsed.transactionData.getReadWrite()].map((key) => key.toXdr('base64')));
  const more = spare.filter((key) => !named.has(key.toXdr('base64')));
  if (!more.length) return rehearsed;
  const { instructions, diskReadBytes, writeBytes } = rehearsed.transactionData.build().resources;
  const transactionData = rehearsed.transactionData
    .appendFootprint([], more)
    .setResources(instructions + SPARE.instructions * more.length, diskReadBytes, writeBytes + SPARE.writeBytes * more.length)
    .setResourceFee(BigInt(rehearsed.minResourceFee) + SPARE.fee * BigInt(more.length));
  return { ...rehearsed, transactionData };
}

/** Asks a contract something. Nothing is signed, sent or paid. */
export async function ask(call: Call): Promise<unknown> {
  const { result } = await rehearse(draft(new Account(NOBODY, '0'), call));
  return result ? scValToNative(result.retval) : null;
}

/**
 * Has a call signed and waits until the network has carried it out. `leaving` hears that it is signed and about to go,
 * and the moment after which it can no longer arrive.
 */
export async function send(signer: Signer, call: Call, leaving: (dropped: number) => void = () => {}): Promise<Sent> {
  // A call names the entries it will touch. If someone else seals a letter in the
  // same moment, ours names the wrong number and fails without changing anything.
  // Rehearsing again either finds the new entry or gives the real reason.
  for (let attempt = 0; attempt < signer.tries; attempt++) {
    if (attempt) await pause(500 + Math.random() * 1500);
    const number = await accountNumber(signer.address);
    if (number === null) throw trouble('NoFees');
    const plan = draft(new Account(signer.address, number), call, signer.validFor);
    const rehearsed = await rehearse(plan);
    // A rehearsal accepts a missing signature and only names it.
    if (rehearsed.result?.auth.some((entry) => entry.credentials.type !== 'sorobanCredentialsSourceAccount')) throw trouble('Unexpected');
    const signed = await signer.sign(assembleTransaction(plan, withSpare(rehearsed, call.spare ?? [])).build());
    const dropped = Number(signed.timeBounds?.maxTime ?? 0) * 1000;
    if (dropped - Date.now() < 5_000) throw trouble('SlowHand');
    leaving(dropped);
    const sent = await deliver(signed);
    if (sent) return sent;
  }
  throw trouble('Crowded');
}

/** Sends a signed call and follows it. Returns `null` if it failed without any effect and may be tried again. */
async function deliver(signed: Transaction): Promise<Sent | null> {
  const hash = signed.hash().reduce((text, byte) => text + byte.toString(16).padStart(2, '0'), '');
  const lastSecond = Number(signed.timeBounds?.maxTime ?? 0);
  const giveUp = (lastSecond + 30) * 1000;
  let accepted = false;
  while (Date.now() < giveUp) {
    // The hash makes a second delivery harmless, so a lost answer is just asked for again.
    if (!accepted) {
      const answer = await server.sendTransaction(signed).catch(() => null);
      if (answer?.status === 'ERROR') {
        const reason = answer.errorResult?.result.type;
        if (reason === 'txInsufficientBalance' || reason === 'txNoAccount') throw trouble('NoFees');
        if (reason === 'txTooLate' || reason === 'txTooEarly') throw trouble('WrongClock');
        return null;
      }
      accepted = answer?.status === 'PENDING' || answer?.status === 'DUPLICATE';
    }
    await pause(accepted ? 1000 : 2000);
    const seen = await server.getTransaction(hash).catch(() => null);
    if (seen?.status === Api.GetTransactionStatus.SUCCESS) {
      return { hash, value: seen.returnValue ? scValToNative(seen.returnValue) : null };
    }
    if (seen?.status === Api.GetTransactionStatus.FAILED) return null;
    if (seen && Number(seen.latestLedgerCloseTime) > lastSecond) throw trouble(accepted ? 'Expired' : 'Crowded');
  }
  throw trouble('Lost');
}

const beingFunded = new Map<string, Promise<boolean>>();
/** Has the test network open an account and fill it with play money for fees, once however many ask. Says whether it had to. */
export function fund(address: string): Promise<boolean> {
  const running = beingFunded.get(address) ?? openAccount(address).finally(() => beingFunded.delete(address));
  beingFunded.set(address, running);
  return running;
}

async function openAccount(address: string): Promise<boolean> {
  if ((await accountNumber(address)) !== null) return false;
  for (let attempt = 0; attempt < 3; attempt++) {
    // It may answer late or never, and refused also means "already done", so only the account itself tells.
    void fetch(`${NETWORK.friendbot}?addr=${address}`, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
    for (let look = 0; look < 10; look++) {
      await pause(1000);
      if ((await accountNumber(address)) !== null) return true;
    }
  }
  throw trouble('FaucetDown');
}
