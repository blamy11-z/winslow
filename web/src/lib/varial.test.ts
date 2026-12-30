import { Account, Contract, Keypair, TransactionBuilder } from '@stellar/stellar-sdk/base';
import { beforeEach, expect, test, vi } from 'vitest';
import { NETWORK } from './network.ts';
import { byVarial, connect, stopSigning } from './varial.ts';

const owner = Keypair.random();
const call = (method = 'give') =>
  new TransactionBuilder(new Account(owner.publicKey(), '7'), { fee: '100', networkPassphrase: NETWORK.passphrase }).setTimeout(180).addOperation(new Contract(NETWORK.letters).call(method)).build();
const signedBy = (key: Keypair, xdr: string) => {
  const signed = TransactionBuilder.fromXDR(xdr, NETWORK.passphrase);
  signed.sign(key);
  return signed.toXDR();
};

/** The extension, as its owner might have set it up. */
const wallet = vi.hoisted(() => ({
  isConnected: vi.fn(), requestAccess: vi.fn(), getNetworkDetails: vi.fn(), signTransaction: vi.fn(), addToken: vi.fn(), disconnect: vi.fn(),
}));
vi.mock('@stellar/varial-sdk', () => ({ default: wallet }));

beforeEach(() => {
  vi.clearAllMocks();
  wallet.isConnected.mockResolvedValue({ isConnected: true });
  wallet.requestAccess.mockResolvedValue({ address: owner.publicKey() });
  wallet.getNetworkDetails.mockResolvedValue({ networkPassphrase: NETWORK.passphrase });
  wallet.signTransaction.mockImplementation(async (xdr: string) => ({ signedTxXdr: signedBy(owner, xdr), signerAddress: owner.publicKey() }));
});

const sign = async (asked = call()) => (await byVarial(owner.publicKey())).sign(asked);
const code = (promise: Promise<unknown>) => promise.then(() => 'fine', (error: { code: string }) => error.code);

test('a signed call goes on as it was asked for', async () => {
  const asked = call();
  const signed = await sign(asked);
  expect(signed.hash()).toEqual(asked.hash());
  expect(signed.signatures).toHaveLength(1);
});

test('another call than the one asked for is not sent', async () => {
  wallet.signTransaction.mockResolvedValue({ signedTxXdr: signedBy(owner, call('take').toXDR()), signerAddress: owner.publicKey() });
  expect(await code(sign())).toBe('NoSignature');
});

test('a signature of another account is not sent, whatever the wallet says about it', async () => {
  const other = Keypair.random();
  wallet.signTransaction.mockImplementation(async (xdr: string) => ({ signedTxXdr: signedBy(other, xdr), signerAddress: other.publicKey() }));
  expect(await code(sign())).toBe('OtherAccount');
  wallet.signTransaction.mockImplementation(async (xdr: string) => ({ signedTxXdr: signedBy(other, xdr), signerAddress: owner.publicKey() }));
  expect(await code(sign())).toBe('OtherAccount');
});

test('no is an answer', async () => {
  wallet.signTransaction.mockResolvedValue({ signedTxXdr: '', signerAddress: '', error: { code: -4, message: 'The user rejected this request.' } });
  expect(await code(sign())).toBe('Declined');
  wallet.requestAccess.mockResolvedValue({ address: '', error: { code: -4, message: 'The user rejected this request.' } });
  expect(await code(connect())).toBe('Declined');
});

test('whoever stops waiting is not signed for later', async () => {
  let answer = (): void => {};
  wallet.signTransaction.mockImplementation((xdr: string) => new Promise((done) => (answer = () => done({ signedTxXdr: signedBy(owner, xdr), signerAddress: owner.publicKey() }))));
  const asked = code(sign());
  await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalled());
  stopSigning();
  answer();
  expect(await asked).toBe('Stopped');
});

test('a wallet on another network hears that before it is asked for access, which it gives for one network only', async () => {
  wallet.getNetworkDetails.mockResolvedValue({ networkPassphrase: 'Public Global Stellar Network ; September 2015' });
  expect(await code(connect())).toBe('OtherNetwork');
  expect(wallet.requestAccess).not.toHaveBeenCalled();
});

test('a wallet that is missing or set to real money is not used', async () => {
  wallet.getNetworkDetails.mockResolvedValue({ networkPassphrase: 'Public Global Stellar Network ; September 2015' });
  expect(await code(connect())).toBe('OtherNetwork');
  expect(await code(sign())).toBe('OtherNetwork');
  wallet.isConnected.mockResolvedValue({ isConnected: false });
  expect(await code(connect())).toBe('NoWallet');
});
