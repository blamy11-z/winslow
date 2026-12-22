// Opens a letter without the site: with nothing but its link, the public history of Stellar and the public clock.
//
//   node scripts/recover.mjs '<the link>' [--archive]
//
// The sealed text is looked up through Horizon. With --archive, or when Horizon does not answer, it is taken from
// the history archives that Stellar's validators publish as plain files.

import { writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { openSite } from './lib/site.mjs';

const ARCHIVE = 'https://history.stellar.org/prd/core-testnet/core_testnet_001';

const args = process.argv.slice(2);
const [, id, secret] = /(\d+)\/([\w-]{22})$/.exec(args.find((arg) => !arg.startsWith('--')) ?? '') ?? [];
if (!id) {
  console.error("usage: node scripts/recover.mjs '<the link of a letter>' [--archive]");
  process.exit(2);
}

const say = (what, value) => console.log(`${what.padEnd(12)}${value}`);
const site = await openSite();
try {
  const { readLetter, sealedIn, sealedText, signatureFor } = await site.load('letters');
  const { linkBytes, open, readOutside } = await site.load('sealing');
  const { xdr } = await site.stellar();

  /** Everything the ledger carried, from the archive file that covers it. Archives are written every 64 ledgers. */
  async function fromArchive(letter) {
    const name = (Math.floor(letter.ledger / 64) * 64 + 63).toString(16).padStart(8, '0');
    const response = await fetch(`${ARCHIVE}/transactions/${name.slice(0, 2)}/${name.slice(2, 4)}/${name.slice(4, 6)}/transactions-${name}.xdr.gz`);
    if (!response.ok) throw new Error('The archive for this ledger is not published yet. It takes about five minutes.');
    const file = gunzipSync(Buffer.from(await response.arrayBuffer()));
    // Records one after the other, each with its length in front. The highest bit of a length is only a marker.
    for (let at = 0; at < file.length; ) {
      const length = file.readUInt32BE(at) & 0x7fffffff;
      const entry = xdr.TransactionHistoryEntry.fromXdr(file.subarray(at + 4, at + 4 + length));
      at += 4 + length;
      if (entry.ledgerSeq !== letter.ledger) continue;
      for (const envelope of envelopesIn(entry)) {
        for (const sealed of sealedIn(envelope.toXdr('base64'))) if (await fingerprint(sealed) === letter.hash) return sealed;
      }
    }
    throw new Error('The archive does not have this letter.');
  }
  function envelopesIn(value) {
    if (value instanceof xdr.TransactionEnvelope) return [value];
    if (!value || typeof value !== 'object' || value instanceof Uint8Array) return [];
    return Object.values(value).flatMap(envelopesIn);
  }
  const fingerprint = async (bytes) => Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex');

  const letter = await readLetter(Number(id));
  say('letter', `${id}, sealed ${new Date(letter.sealedAt).toUTCString()}`);
  let from = 'archive';
  let sealed;
  if (!args.includes('--archive')) sealed = await sealedText(letter).then((text) => ((from = 'Horizon'), text), () => null);
  sealed ??= await fromArchive(letter);
  say(from, `ledger ${letter.ledger.toLocaleString('en-US')}, ${sealed.length.toLocaleString('en-US')} bytes`);
  say('fingerprint', `${letter.hash.slice(0, 16)}… matches`);
  const link = linkBytes(secret);
  const outside = await readOutside(sealed, link);
  if (Date.now() < letter.opensAt) {
    say('too early', `it opens ${new Date(letter.opensAt).toUTCString()}`);
  } else {
    const signature = await signatureFor(letter.round);
    say('clock', `round ${letter.round.toLocaleString('en-US')} is signed ${signature.slice(0, 16)}…`);
    const inside = await open(sealed, link, signature);
    console.log(`\nTo ${outside.to || 'whoever finds it'}, from ${outside.from || 'someone'}\n`);
    console.log(inside.text);
    for (const part of [inside.photo, inside.voice]) {
      if (!part) continue;
      const file = `letter-${id}.${part.type.split('/')[1].replace(/[^a-z0-9]/g, '')}`;
      writeFileSync(file, part.bytes);
      console.log(`\nsaved ${file}`);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await site.close();
}
