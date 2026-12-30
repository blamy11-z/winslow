// Somebody's own wallet: the Varial extension, which was called Freighter until 2026. The keys stay in it, and it asks
// its owner before every signature. All this site ever learns is the address.

import { Keypair, Transaction, TransactionBuilder } from '@stellar/stellar-sdk/base';
import { trouble } from './errors.ts';
import { NETWORK, type Signer } from './network.ts';

/** Loaded only when somebody uses a wallet of their own. */
const sdk = async () => {
  const loaded = await import('@stellar/varial-sdk');
  return loaded.default ?? loaded;
};

/** Seconds somebody has to read what the wallet shows and to confirm it, the network's few seconds included. */
const TIME_TO_CONFIRM = 180;
/** What the extension answers when its owner says no, and also when its window was closed for any other reason. */
const DECLINED = -4;

/** An extension that was switched off or reloaded never answers, so nothing here waits forever. */
async function within<T>(seconds: number, answer: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, fail) => (timer = setTimeout(() => fail(trouble('SlowHand')), seconds * 1000)));
  try {
    return await Promise.race([answer, late]);
  } finally {
    clearTimeout(timer);
  }
}

let stop = (): void => {};
/** Stops waiting for a signature. If the wallet still gives one later, it is not sent. */
export const stopSigning = (): void => stop();

const failed = (error: { code: number }) => trouble(error.code === DECLINED ? 'Declined' : 'NoSignature');

export const isThere = async (): Promise<boolean> => (await (await sdk()).isConnected()).isConnected;

/** A wallet that is set to real money would sign for a network where these letters do not exist. */
async function onTestNetwork(): Promise<void> {
  const { getNetworkDetails } = await sdk();
  const { networkPassphrase, error } = await within(10, getNetworkDetails());
  if (error) throw failed(error);
  if (networkPassphrase !== NETWORK.passphrase) throw trouble('OtherNetwork');
}

/** Asks for the address. The wallet shows its own window the first time. */
export async function connect(): Promise<string> {
  if (!(await isThere())) throw trouble('NoWallet');
  // Access is given for one network only. On the wrong one, somebody would have to give it twice.
  await onTestNetwork();
  const { requestAccess } = await sdk();
  const { address, error } = await within(TIME_TO_CONFIRM, requestAccess());
  if (error) throw failed(error);
  if (!address) throw trouble('NoSignature');
  return address;
}

/** The wallet forgets this site, if it is new enough to know how. */
export const disconnect = async (): Promise<void> => void (await (await sdk()).disconnect().catch(() => null));

/** Has the wallet list the test dollar, so that its owner sees there what is on the page here. */
export async function showDollars(): Promise<void> {
  if (!(await isThere())) throw trouble('NoWallet');
  await onTestNetwork();
  const { addToken } = await sdk();
  const { error } = await within(TIME_TO_CONFIRM, addToken({ contractId: NETWORK.testDollar, networkPassphrase: NETWORK.passphrase }));
  if (error) throw failed(error);
}

/** Only the very call that was asked for, signed by the very account that was asked, goes on to the network. */
export function checked(asked: Transaction, answer: { signedTxXdr: string; signerAddress: string }, address: string): Transaction {
  if (answer.signerAddress && answer.signerAddress !== address) throw trouble('OtherAccount');
  const signed = TransactionBuilder.fromXDR(answer.signedTxXdr, NETWORK.passphrase);
  const hash = asked.hash();
  if (!(signed instanceof Transaction) || !same(signed.hash(), hash)) throw trouble('NoSignature');
  const owner = Keypair.fromPublicKey(address);
  if (!signed.signatures.some((one) => owner.verify(hash, one.signature))) throw trouble('OtherAccount');
  return signed;
}

const same = (one: Uint8Array, other: Uint8Array) => one.length === other.length && one.every((byte, at) => byte === other[at]);

/** Signs calls with the connected wallet, once it answers and is on the right network. */
export async function byVarial(address: string): Promise<Signer> {
  if (!(await isThere())) throw trouble('NoWallet');
  await onTestNetwork();
  return {
    address,
    validFor: TIME_TO_CONFIRM,
    // Every try opens the wallet's window once more.
    tries: 2,
    async sign(call) {
      const { signTransaction } = await sdk();
      const stopped = new Promise<never>((_, fail) => (stop = () => fail(trouble('Stopped'))));
      const { error, ...answer } = await within(TIME_TO_CONFIRM, Promise.race([signTransaction(call.toXDR(), { networkPassphrase: NETWORK.passphrase, address }), stopped]));
      if (error) throw failed(error);
      return checked(call, answer, address);
    },
  };
}
