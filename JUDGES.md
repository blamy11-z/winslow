# Review Winslow in five minutes

Winslow seals letters, photos, voices and money until a day you pick. Nobody can open them early, the writer included.

**1. Lock a line away for one minute (2 min).** Open [winslow-letters.pages.dev/#/minute](https://winslow-letters.pages.dev/#/minute), or run `npm start` and go to http://localhost:4180/#/minute. Write a line on the paper and seal it. While it waits, pull at the red seal or press *Try to open it now*: you should see a refusal that names the second whose key does not exist yet. When the minute is over the envelope opens by itself and the line is back. The link under the button shows the transaction on Stellar. The first seal takes about ten seconds longer, because it also makes a test wallet.

**2. See that it is not a promise (1 min).** Scroll to *The key doesn't exist yet.* The keys are live: a new one every three seconds, its notches cut from the signature that just arrived from [drand](https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/public/latest). To the right of *now* there are only blanks, and the red one is Emma's. Ask the clock for [her number, 224408212](https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/public/224408212), and it answers `425`, too early: that signature will be made on December 22, 2044.

**3. Open a letter without us (1 min).** The site is not needed to read a letter:

```bash
npm run recover -- 15/RW0dgFAPmOj5P3xcDwSBLA --archive
```

You should see a letter about pancakes, read from the files that Stellar's validators publish. Leave out `--archive` to go through Horizon. (`npm start` has installed what the script needs.)

**4. Watch everything that must fail, fail (runs by itself, about 2 min).** `npm run smoke` lives through a letter with real transactions: sealed with a photo and money, topped up by someone else, refused early, refused with a wrong link, opened on time, paid out once, refused the second time, and read again with the clock switched off. It needs no keys and ends with `All 18 steps passed.`

**5. Read the part that has to be right.** [`contracts/letters/src/contract.rs`](contracts/letters/src/contract.rs) is the contract, [`clock.rs`](contracts/letters/src/clock.rs) checks the BLS signature, [`web/src/lib/sealing.ts`](web/src/lib/sealing.ts) is all of the encryption. [docs/spec.md](docs/spec.md) says why each piece is the way it is.

**Got a Stellar wallet?** Under [*Yours*](https://winslow-letters.pages.dev/#/mine) you can connect Varial, which used to be Freighter, set to Test Net. *Add $500* fills it with play money. A letter with money in it then asks you twice, once to seal it and once to pay, and both transactions are signed by your own address.

## Honest limits

- Test network, play money, no outside audit. The test network is wiped two to four times a year.
- A lost link is a lost letter. There is nothing we could do about it, by design.
- The clock is trusted in one way: more than half of its machines together could sign early, and if all of it stopped, letters that still wait would stay shut.
- The example letters are written by us.
