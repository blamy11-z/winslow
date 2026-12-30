# Winslow

Letters that stay shut until the day you pick.

Write a letter with a photo, half a minute of your voice or some money in it, and choose when it opens: in a minute, on New Year's Day, on your daughter's eighteenth birthday. Until that second nobody can read it. Not the person who has the link, not you, not us.

![The first screen](docs/first-screen.jpg)

**Try it:** [winslow-letters.pages.dev](https://winslow-letters.pages.dev). **In one minute:** [seal a line and get it back](https://winslow-letters.pages.dev/#/minute). **Watch:** [the demo, under two minutes](https://youtu.be/4fZYhhW_AyI). **In five:** [JUDGES.md](JUDGES.md). **How it is built:** [docs/spec.md](docs/spec.md).

## Who it is for

People already write to the future. FutureMe says it has sent [over 20 million letters in 20 years](https://www.futureme.org/). Every one of them is stored by a company, and [its terms](https://memories.net/terms-and-conditions) (12.1) ask people not to put sensitive personal information in them. It cannot be otherwise as long as somebody has to keep the letter and be trusted not to look.

Winslow takes that somebody away:

- A parent writes to a newborn and puts $50 in. Grandma adds $25 next year. The money can only be taken with the letter's link, and only from the day on.
- Someone seals a bet or a prediction for everyone. Its title and date are public today, its text on the day, and nobody can say it was changed.
- Someone writes to themselves and really cannot peek.

## What is new here

| | Can somebody read it early? | Who keeps it? | What is inside? |
|---|---|---|---|
| A letter to the future at a company | the company could | the company | words, sometimes pictures |
| [Timevault](https://timevault.drand.love/), drand's own demo | no | you: it hands you a block of ciphertext to look after | words |
| A Stellar [claimable balance](https://developers.stellar.org/docs/build/guides/transactions/claimable-balances) with a date | there is nothing to read | the network | money |
| Winslow | no | the network | words, a photo, a voice, money |

None of the parts is ours alone. Timelock encryption comes from drand, dated payments from Stellar, and other Soroban contracts check drand's signatures too, for random numbers ([Drand-Relay](https://github.com/kaankacar/Drand-Relay)) and for sealed bids ([Stelvin](https://github.com/mericcintosun/stelvin)). New, as far as we could find on December 22, 2026, is what they make together: something a parent can use, with words nobody can read early, money beside them, and a way to open it that needs neither our site nor us.

## How to run

Node 22.12 or newer. One command, no keys and no settings:

```bash
npm start
```

It installs, builds and opens the site at http://localhost:4180. The site talks to Stellar's test network and to the public clock directly; there is no server of ours. A test wallet is made in the browser the first time you seal something, so there is nothing to set up. To use a wallet of your own, connect [Varial](https://varialwallet.com) (it used to be called Freighter) under *Yours*, set to Test Net. It then signs what you seal and what you pay, *Add $500* puts play money in it, and money you take out of a letter goes there. Varial signs only for sites with a certificate, so on `localhost` first allow others in its Settings, under Security and Advanced settings. The live site needs nothing.

| | |
|---|---|
| `npm run check` | types and unit tests of the site |
| `npm run test:contracts` | 17 tests of the letters contract and 7 of the test dollar (Rust 1.100) |
| `npm run smoke` | the whole life of a letter in 18 steps with real transactions, about 2 minutes, no keys needed |
| `npm run recover -- '<link>'` | opens a letter without the site |
| `node scripts/cost.mjs <hash>` | what a letter cost, and what it would cost today on both networks |

## How it works

A letter has two locks, and both are closed in the browser before anything is sent.

1. **The link.** 16 random bytes that exist only in the letter's link, after the `#`, which browsers never send to a server.
2. **The time.** [Timelock encryption](https://docs.drand.love/docs/timelock-encryption/) to a future round of [drand's quicknet](https://docs.drand.love/blog/2023/10/16/quicknet-is-live/). Every three seconds a group of independent organizations signs the number of the current round. That signature is the key, so before its second it does not exist.

Stellar does four things that a file on a server could not:

- **Keeps the letter.** The sealed text is an argument of the call that seals it, so it is part of the ledger's history. The contract stores its SHA-256 and the ledger to look in.
- **Holds the money.** Anyone can add to a letter. Taking it out needs a signature by a key derived from the link, and the ledger's clock must be past the day. What nobody has taken a year later goes back to the writer.
- **Checks the clock.** `strike` verifies drand's BLS12-381 signature on chain and keeps it. From then on the letter opens even if drand is gone.
- **Proves the date.** A public letter has a title, a date and a fingerprint from the first minute.

If this site disappears, `npm run recover` still opens a letter from its link: through Horizon, or with `--archive` from the plain files that Stellar's validators publish.

## On the test network

| | |
|---|---|
| Letters | [`CBOD4ZR63YXXM7NM5476C6PXVWUMAIBWJZVLREYX5WQR6UQHUNUV4CWS`](https://stellar.expert/explorer/testnet/contract/CBOD4ZR63YXXM7NM5476C6PXVWUMAIBWJZVLREYX5WQR6UQHUNUV4CWS) |
| Test dollar | [`CBPPP23ZJL627WWUOWSWBCACVQA6BCJ5XPFHY2LKA2DOX4BVWPCECDMN`](https://stellar.expert/explorer/testnet/contract/CBPPP23ZJL627WWUOWSWBCACVQA6BCJ5XPFHY2LKA2DOX4BVWPCECDMN) |
| A second copy, for `npm run smoke` | [`CDQZW7IEBLK5PX6TTBWPWTLK63QPLIBCVPPDN7G4H6DDNV6ZHYTJSLJK`](https://stellar.expert/explorer/testnet/contract/CDQZW7IEBLK5PX6TTBWPWTLK63QPLIBCVPPDN7G4H6DDNV6ZHYTJSLJK) |

One letter from beginning to end, from a run of `npm run smoke` on December 22, 2026:

| Step | Transaction |
|---|---|
| Sealed with a 110 KB photo and $50 | [`6a4be05a…`](https://stellar.expert/explorer/testnet/tx/6a4be05a7a6f68038d81b49b6b935d2d3b248338d811bbc5b4f65896d2047dca) |
| Someone else adds $25 | [`b3c11dbc…`](https://stellar.expert/explorer/testnet/tx/b3c11dbcc9457927d67104bfb62f565ccc9f2226cf4a5b4fa9028bd0f9c1382a) |
| The $75 is taken with the link, after the day | [`1c395309…`](https://stellar.expert/explorer/testnet/tx/1c395309582c62854a41b87fa5a516d16d82d96ccfadeadb7d603d99329407ba) |
| The contract checks the clock's signature and keeps it | [`68ce2ad0…`](https://stellar.expert/explorer/testnet/tx/68ce2ad026c50489dfb2b79327db59385360c3fa4647ea4a9a37fdc32082a5d5) |

**What it costs.** This letter would cost 0.13 XLM on the test network today and works out at 0.11 XLM with the main network's settings, nearly all of it rent for one entry of 508 bytes. (Figures of December 22, 2026. The run above really paid 115 XLM: that afternoon the test network stored more than its target, and rent climbs steeply from there. The target was raised the same evening.) `node scripts/cost.mjs <hash>` reads both networks and does the sum for any letter of the last seven days.

## What it cannot do

- **Bring back a link.** We never see it. Without it the letter stays shut for good.
- **Outlive its clock.** If the organizations behind drand stop before the day, nobody gets the key. If more than half of their machines worked together, they could make it early. When quicknet started, that was [12 of 22](https://docs.drand.love/blog/2023/10/16/quicknet-is-live/).
- **Remind anyone.** There is no server, so no email. The site offers a calendar file and a card to print.
- **Hide everything.** Who sealed a letter, when, for which day, how much money is inside and roughly how long it is are public. A public letter cannot hold money, because its secret is known to all.
- **Keep anything real yet.** This is the test network: the dollars are play money, and [the network is wiped](https://developers.stellar.org/docs/networks#testnet-and-futurenet-data-reset) two to four times a year, with the letters in it. An opened letter can be saved as one file, with its photo and voice inside. No one outside has audited the contract or the encryption.

## What comes next

1. Someone outside reviews the contract and the encryption. Nothing real goes in before that.
2. The main network with USDC. The contract takes any SEP-41 token already, so this is a setting, not a rewrite.
3. Fees paid for the writer, so that nobody needs a wallet to write to their daughter. Today the site makes a test wallet by itself, and only people who have a wallet need to know the word; a sponsored account would keep it that way.

**Who would pay.** Sealing costs about a tenth of an XLM, so the letter itself can stay free. What we would sell is the paper: a printed card with the code in a real sealed envelope, for births, weddings and graduations. That is a plan. Nobody has paid for anything yet.

## What is invented

The 27 letters under *Open letters* that came with the site were written by us, and the people in them do not exist. The first page shows what is inside one of them, Emma's, although it is sealed until 2044: we can, because we wrote it, not because we could open it. The transactions behind them are real. The test dollar is a token of ours that anyone can mint; the letters contract takes any SEP-41 token, so real USDC would need no change in the code.

## In the repository

```
contracts/letters      the contract: seal, give, take, strike, give_back
contracts/test-dollar  play money with a public mint
web                    the site: Svelte 5, no backend
scripts                smoke test, example letters, recovery, cost
docs/spec.md           formats, rules and the reasons behind them
```

MIT license. The typefaces are Literata and Figtree, both under the SIL Open Font License; they come with `npm ci` and are served by the site itself.
