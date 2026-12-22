// Saves the open letters next to the site, so that the first page is there before the network answers.
//
//   node scripts/snapshot.mjs

import { writeFileSync } from 'node:fs';
import { openSite } from './lib/site.mjs';

const site = await openSite();
try {
  const { openLetter, outsideOf, publicLetters } = await site.load('letters');
  const { letters, count } = await publicLetters();
  const opened = letters.filter((letter) => letter.opensAt < Date.now());
  const said = Object.fromEntries(
    await Promise.all(opened.map(async (letter) => [letter.id, { text: (await openLetter(letter, letter.everyone.link)).text, ...(await outsideOf(letter, letter.everyone.link)) }])),
  );
  writeFileSync(new URL('../web/public/snapshot.json', import.meta.url), JSON.stringify({ letters, count, said }));
  console.log(`${letters.length} open letters of ${count}, ${opened.length} of them can be read`);
} finally {
  await site.close();
}
