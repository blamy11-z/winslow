// Turns every way a call can fail into a sentence a person can read. The numbers are the ones in
// contracts/letters/src/errors.rs, where they never change.

/** A failure with a sentence that can be shown as it is. */
export class LetterError extends Error {
  readonly code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'LetterError';
    this.code = code;
  }
}

export const REFUSALS: Readonly<Record<number, readonly [code: string, message: string]>> = {
  1: ['NoSuchLetter', 'There is no letter with this number.'],
  10: ['BadDay', 'Pick a moment in the future, at most a hundred years from now.'],
  11: ['BadSize', 'This letter is too big. A smaller photo or a shorter recording will fit.'],
  12: ['BadTitle', 'Give it a title, and a shorter one.'],
  20: ['TooEarly', 'It is not time yet.'],
  21: ['BadSignature', 'The clock has not signed this moment yet.'],
  29: ['PublicLetter', 'A letter everyone can read cannot hold money.'],
  30: ['BadAmount', 'Type an amount above zero.'],
  31: ['AlreadyTaken', 'The money in this letter was already taken out.'],
  32: ['NoMoney', 'There is no money in this letter.'],
  33: ['NotUnclaimed', 'Money goes back to the writer only a year after the day.'],
  34: ['TransferRefused', 'There is not enough money in this wallet.'],
  35: ['TransferMismatch', 'The money did not arrive in full, so nothing was changed.'],
  36: ['Overflow', 'That number is too large.'],
};

/** Failures that do not come from the rules of a letter. */
export const TROUBLES = {
  Offline: 'We cannot reach the network right now. Check your connection and try again.',
  Crowded: 'The network is very busy right now. Nothing was changed. Please try again in a minute.',
  Expired: 'This took too long, so it was dropped. Nothing was changed. Please try again.',
  Lost: 'The connection broke before we got an answer. Reload the page to see if it went through before you try again.',
  Busy: 'One moment, your last step is still going through.',
  Changed: 'The money inside has changed in the meantime, so nothing was sent. Look at it and decide again.',
  Elsewhere: 'Another tab of this site is still busy with your last step. Finish it there first.',
  Unsaved: 'To find Varial this page has to be loaded again, and what you added would be lost. Stop the recording, or seal the letter first.',
  WrongClock: 'The clock on this device is wrong. Set the right time and try again.',
  NoFees: 'This wallet cannot cover the network fee.',
  NoStorage: 'This browser does not let the site save anything. Try a normal window instead of a private one.',
  NoWallet: 'Varial does not answer. Is the extension there, and switched on in this browser?',
  OtherNetwork: 'Your wallet is on another network. Switch Varial to Test Net and try again.',
  OtherAccount: 'Varial signed with another account, so it was not sent. Disconnect it under Yours, then connect the one you want.',
  Declined: 'Your wallet did not confirm it.',
  Stopped: 'You stopped before your wallet answered.',
  Gone: 'Your wallet was disconnected in the meantime.',
  NoSignature: 'Your wallet did not sign it. Unlock it and try again.',
  SlowHand: 'That took too long, so it was not sent. Please try again.',
  FaucetDown: 'The test network is not giving out XLM for its fees right now. Please try again in a minute.',
  Missing: 'The letters cannot be loaded right now.',
  BadLink: 'This link does not open this letter. Part of it is missing or wrong. Ask for it again and copy all of it.',
  Damaged: 'This letter cannot be read. It was not sealed by this site.',
  NotFound: 'The letter was sealed, but its text could not be found on the network yet. Try again in a minute.',
  TooEarly: 'It is not time yet.',
  ClockSilent: 'The clock that opens letters is not answering. The letter is safe. Try again in a minute.',
  Unexpected: 'Something went wrong and nothing was changed. Please try again.',
} as const;

export type Trouble = keyof typeof TROUBLES;

export const trouble = (code: Trouble): LetterError => new LetterError(TROUBLES[code], code);

/** What the contract would say, for a rule that the site already sees is broken. */
export function rule(number: number): LetterError {
  const [code, message] = REFUSALS[number] ?? ['Unexpected', TROUBLES.Unexpected];
  return new LetterError(message, code);
}

/** The reason a contract call was refused, from the text the network gives for it. */
export function refusal(reason: string): LetterError {
  const number = /Error\(Contract, #(\d+)\)/.exec(reason)?.[1];
  if (number) return rule(Number(number));
  // The only things a call can get cryptographically wrong are the link's key and the clock's signature.
  return trouble(/Error\(Crypto, /.test(reason) ? 'BadLink' : 'Unexpected');
}
