// Test keys live in the Stellar CLI's own store, never in this repository.

import { execFileSync } from 'node:child_process';

const cli = (...args) => execFileSync('stellar', ['keys', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

let known;

/** The key called `winslow-<name>`, made on first use. */
export function key(Keypair, name) {
  const full = `winslow-${name}`;
  known ??= new Set(cli('ls').split(/\s+/));
  if (!known.has(full)) {
    cli('generate', full);
    known.add(full);
  }
  return Keypair.fromSecret(cli('secret', full));
}
