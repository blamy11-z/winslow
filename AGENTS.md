# For coding agents

Start with [docs/spec.md](docs/spec.md) for the formats and the rules that must hold.

## Commands

| | |
|---|---|
| `npm start` | install, build and serve the site at http://localhost:4180 |
| `npm run dev --prefix web` | the same with live reload, after `npm ci --prefix web` |
| `npm run check` | svelte-check and vitest |
| `npm run test:contracts` | `cargo test --lib` |
| `npm run smoke` | a letter's whole life on the test network, no keys needed |

Node 22.12 or newer. Rust and the Stellar CLI are only needed for the contracts and for `scripts/seed.mjs`.

## Things that are easy to break

- `MAX_SEALED` in `web/src/lib/sealing.ts` and `MAX_BYTES` in `contracts/letters/src/contract.rs` are the same number.
- The numbers in `contracts/letters/src/errors.rs` are public. Never reuse one; add its sentence to `web/src/lib/errors.ts`.
- Everything about the locks is in `sealing.ts`. A change to the format needs a new version byte, and version 1 must stay readable.
- The secret of a letter lives after the `#` of its link. Never put it into a request, a log or an analytics event.
- `web/public/snapshot.json` only makes the first page appear at once. `npm run snapshot` renews it; the site works without it.
- A connected wallet is asked only for `seal` and `give`. `web/src/lib/varial.ts` is the only file that talks to it, and it is loaded only when somebody connects one.
- Set `VITE_LETTERS` to try another copy of the contract.
