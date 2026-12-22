# Winslow

Letters that stay shut until the day you pick.

Write a letter with a photo, half a minute of your voice or some money in it, and choose when it opens: in a minute, on New Year's Day, on your daughter's eighteenth birthday. Until that second nobody can read it. Not the person who has the link, not you, not us.

![The first screen](docs/first-screen.png)

**In five minutes:** [JUDGES.md](JUDGES.md). **How it is built:** [docs/spec.md](docs/spec.md).

## Who it is for

People already write to the future. FutureMe says it has sent [over 20 million letters in 20 years](https://www.futureme.org/). Every one of them is stored by a company, and [its terms](https://memories.net/terms-and-conditions) (12.1) ask people not to put anything sensitive in them. It cannot be otherwise as long as somebody has to keep the letter and be trusted not to look.

Winslow takes that somebody away:

- A parent writes to a newborn and puts $50 in. Grandma adds $25 next year. The money can only be taken with the letter's link, and only on the day.
- Someone seals a bet or a prediction for everyone. Its title and date are public today, its text on the day, and nobody can say it was changed.
- Someone writes to themselves and really cannot peek.

## Run it

Node 22.12 or newer. One command, no keys and no settings:

```bash
npm start
```

It installs, builds and opens the site at http://localhost:4180. The site talks to Stellar's test network and to the public clock directly; there is no server of ours. A test wallet is made in the browser the first time you seal something.

| | |
|---|---|
| `npm run check` | types and unit tests of the site |
| `npm run test:contracts` | 17 tests of the letters contract and 7 of the test dollar (Rust 1.100) |
| `npm run smoke` | the whole life of a letter in 16 steps with real transactions, about 2 minutes, no keys needed |
| `npm run recover -- '<link>'` | opens a letter without the site |
| `node scripts/cost.mjs <hash>` | what a letter cost, and what it would cost on the main network |

## How it works

A letter has two locks, and both are closed in the browser before anything is sent.

1. **The link.** 16 random bytes that exist only in the letter's link, after the `#`, which browsers never send to a server.
2. **The time.** [Timelock encryption](https://docs.drand.love/docs/timelock-encryption/) to a future round of [drand's quicknet](https://docs.drand.love/blog/2023/10/16/quicknet-is-live/). Every three seconds a group of independent organizations signs the number of the current round. That signature is the key, so before its second it does not exist.

Stellar does four things that a file on a server could not:

- **Keeps the letter.** The sealed text is an argument of the call that seals it, so it is part of the ledger's history. The contract stores its SHA-256 and the ledger to look in.
- **Holds the money.** Anyone can add to a letter. Taking it out needs a signature by a key derived from the link, and the ledger's clock must be past the day.
- **Checks the clock.** `strike` verifies drand's BLS12-381 signature on chain and keeps it. From then on the letter opens even if drand is gone.
- **Proves the date.** A public letter has a title, a date and a fingerprint from the first minute.

If this site disappears, `npm run recover` still opens a letter from its link: through Horizon, or with `--archive` from the plain files that Stellar's validators publish.

## On the test network

| | |
|---|---|
| Letters | [`CB3AJ667GDBXAMMBMSNVUPCASH6WN5H5VFN5VOFV72FKHK3UNZ74BWRG`](https://stellar.expert/explorer/testnet/contract/CB3AJ667GDBXAMMBMSNVUPCASH6WN5H5VFN5VOFV72FKHK3UNZ74BWRG) |
| Test dollar | [`CBPPP23ZJL627WWUOWSWBCACVQA6BCJ5XPFHY2LKA2DOX4BVWPCECDMN`](https://stellar.expert/explorer/testnet/contract/CBPPP23ZJL627WWUOWSWBCACVQA6BCJ5XPFHY2LKA2DOX4BVWPCECDMN) |
| A second copy, for `npm run smoke` | [`CBA6DI5I72RAXKOBX2DLTOLZQBYQZQY7HMES7SIIGFI3WA4SR62JAHWE`](https://stellar.expert/explorer/testnet/contract/CBA6DI5I72RAXKOBX2DLTOLZQBYQZQY7HMES7SIIGFI3WA4SR62JAHWE) |

One letter from beginning to end, from a run of `npm run smoke` on December 22, 2026:

| Step | Transaction |
|---|---|
| Sealed with a 60 KB photo and $50 | [`5b3ced77…`](https://stellar.expert/explorer/testnet/tx/5b3ced7721c9f7f49cece80f6bd85d26ebc9f20d38b7895cebbdcfed9ba7dc1e) |
| Someone else adds $25 | [`bfa06123…`](https://stellar.expert/explorer/testnet/tx/bfa06123f8260659ffaffaeea619540295740034748da6c009e37b0187a18432) |
| The $75 is taken with the link, after the day | [`e252b596…`](https://stellar.expert/explorer/testnet/tx/e252b5964bd9f0d9498d47c943826fa926f1cea0f8f12b3c649578da32e4ce7e) |
| The contract checks the clock's signature and keeps it | [`6ad9b0ca…`](https://stellar.expert/explorer/testnet/tx/6ad9b0ca17bc620857d88252f4bf6f5efd9eca76328dd687effe99bd01e9afb8) |

**What it costs.** Sealing that letter cost 73 XLM on the test network, nearly all of it rent for one small entry. The test network stores 7.18 GB against a target of 7, and rent climbs steeply above the target. With the main network's settings of the same day the same call works out at about 0.11 XLM. `scripts/cost.mjs` reads both networks and does the sum.

## What it cannot do

- **Bring back a link.** We never see it. Without it the letter stays shut for good.
- **Outlive its clock.** If the organizations behind drand stop before the day, nobody gets the key. If more than half of their machines worked together, they could make it early. When quicknet started, that was [12 of 22](https://docs.drand.love/blog/2023/10/16/quicknet-is-live/).
- **Remind anyone.** There is no server, so no email. The site offers a calendar file and a card to print.
- **Hide everything.** Who sealed a letter, when, for which day, how much money is inside and roughly how long it is are public. A public letter cannot hold money, because its secret is known to all.
- **Keep anything real yet.** This is the test network: the dollars are play money, and [the network is wiped](https://developers.stellar.org/docs/networks#testnet-and-futurenet-data-reset) two to four times a year, with the letters in it. No one outside has audited the contract or the encryption.

## What is invented

The 17 letters under *Open letters* that came with the site were written by us, and the people in them do not exist. The first page shows what is inside one of them, Emma's, although it is sealed until 2044: we can, because we wrote it, not because we could open it. The transactions behind them are real. The test dollar is a token of ours that anyone can mint; the letters contract takes any SEP-41 token, so real USDC would need no change in the code.

## In the repository

```
contracts/letters      the contract: seal, give, take, strike, give_back
contracts/test-dollar  play money with a public mint
web                    the site: Svelte 5, no backend
scripts                smoke test, example letters, recovery, cost
docs/spec.md           formats, rules and the reasons behind them
```

MIT license. The typefaces, General Sans and Gambetta by Indian Type Foundry, are loaded from Fontshare and are not part of this repository.
