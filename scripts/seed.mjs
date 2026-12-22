// Seals the example letters of scripts/letters.json, one after the other, through the same code the pages use.
// All of them are invented.
//
//   node scripts/seed.mjs
//
// Needs the Stellar CLI, which keeps the writer's test key. Safe to run again: it only seals what is missing.

import { readFileSync } from 'node:fs';
import { key } from './lib/keys.mjs';
import { openSite } from './lib/site.mjs';

const plans = JSON.parse(readFileSync(new URL('letters.json', import.meta.url), 'utf8'));
const site = await openSite();
try {
  const { Keypair } = await site.stellar();
  const writer = key(Keypair, 'writer');
  localStorage.setItem('winslow.wallet', writer.secret());
  const { publicLetters, sealLetter } = await site.load('letters');
  console.log(`writer ${writer.publicKey()}`);
  const there = new Set((await publicLetters()).letters.filter((letter) => letter.from === writer.publicKey()).map((letter) => letter.everyone.title));
  for (const { title, to, from, text, opens, after } of plans) {
    if (there.has(title)) continue;
    const opensAt = opens ? Date.parse(opens) : Date.now() + after * 1000;
    const { id, hash } = await sealLetter({ content: { text }, outside: { to, from }, opensAt, gift: 0, title });
    console.log(`${String(id).padStart(3)}  ${title}  ${hash}`);
  }
} finally {
  await site.close();
}
