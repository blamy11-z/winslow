# How Winslow works

## The locks

```
link   16 random bytes, only in the letter's link
time   32 random bytes, timelock-encrypted to round R of drand quicknet

key of the outside  = HKDF-SHA256(link, "outside")
key of the letter   = HKDF-SHA256(time || link, "letter")
seed for the money  = HKDF-SHA256(link, "claim")      an Ed25519 seed
```

All derivations use the salt `winslow letter 1`. Encryption is AES-256-GCM with a random 12-byte nonce, which WebCrypto provides. Timelock encryption is [tlock-js](https://github.com/drand/tlock-js), unmodified.

The *outside* is the name of the sender and the receiver. The link alone opens it, so that an envelope can say who it is for. The letter needs the link and the clock.

### The sealed bytes

```
1 byte    version, 1
4 + n     outside, locked with the link              padded to 192 characters
4 + n     time, as a tlock ciphertext in ASCII armor
4 + n     letter, locked with both                   padded to a multiple of 512 bytes
```

Lengths are 32-bit little-endian. Inside the letter come a small JSON header (text and media types), the photo and the voice, packed the same way. The whole is at most 120,000 bytes: the network takes 132,096 bytes in one transaction, and the call around the letter needs some of that. The writer's signature covers the letter's SHA-256 and not the letter itself. Signing the plain arguments would put a second copy of the letter into the transaction and halve what fits. The site shrinks photos until they fit and records voices at 14 kbit/s for at most 30 seconds.

## Where the letter is kept

In the call, not in the contract. An entry in the contract's storage pays rent for every kilobyte for as long as it is there, and for a letter that waits eighteen years that is most of the price. The history of the ledger is paid for once.

So `seal` receives the sealed bytes, stores their SHA-256 and the number of the ledger, and forgets them. A reader asks Horizon for the transactions of that ledger, takes the last argument of each call and keeps the one whose fingerprint matches. Validators also publish the same history as files, one for every 64 ledgers, and `scripts/recover.mjs --archive` reads those.

The price of this choice: the letter depends on somebody keeping the history of Stellar. That is what its archives are for, but the contract cannot enforce it.

## The contract

| Function | Who | What |
|---|---|---|
| `seal(from, sealing, content)` | the writer | Stores a letter for a round of the clock, up to 100 years ahead. Returns its number. |
| `give(letter, from, amount)` | anyone | Puts money in, until it is taken. Not into public letters. |
| `strike(round, signature)` | anyone | Checks drand's signature for a round and keeps it. Works once per round, for all letters of that round. |
| `take(letter, to, proof)` | whoever has the link | After the day, pays everything to `to`. |
| `give_back(letter)` | anyone | A year after the day, returns unclaimed money to the writer. |
| `keep(letter)` | anyone | Pays rent ahead. |

`take` and `give_back` decide by the ledger's own clock and do not need a signature of drand. `proof` is an Ed25519 signature over

```
"winslow take" || contract address (XDR) || letter number (u32, big-endian) || to (XDR)
```

made with the key from the link. It names the receiver, so somebody who sees the transaction on its way cannot send the money elsewhere.

### Rules that always hold

1. The contract holds at least the sum of the amounts of all letters that are not taken.
2. Money leaves a letter once, whole, and never before its day.
3. Before the day nothing that was sent to the network is enough to read a letter, public ones included.
4. A stored signature is one that drand's key made for that round.
5. A letter's round, readers and fingerprint never change. There is no owner and no upgrade function.

State is written before money goes out. Money that comes in is counted by what arrived, so a token that takes a fee is refused.

### Archived letters

Rent is paid 30 days ahead, or for the network's minimum if that is longer. After that the entry is archived, not deleted. The next call that touches the letter restores it and pays for that. The site reads an archived letter by rehearsing a call to the `letter` view.

## Who signs

`seal` and `give` need the signature of the address they name. By default that is a test key the site makes and keeps in the browser. Somebody can connect Varial instead, the wallet that was called Freighter: the site learns the address and nothing else, and asks the extension to sign each call. It has three minutes for that. What comes back is sent only if it is the same call, by its hash, with a valid signature of the connected address.

`mint_test`, `take`, `strike` and `give_back` need no signature of the person they are for, so the browser's own key sends them and the wallet is not asked. The money still goes to the connected address: `take` names it inside `proof`.

A call must name the entries it touches, and a letter's number depends on who comes first. So that nobody is asked twice because somebody else sealed a letter in the meantime, the call names the next twelve numbers. It uses one.

The link is saved after the wallet has signed and before the call leaves, so a "no" leaves nothing behind, and a page that closes in between can still find the letter.

Money is remembered the same way: how much has left, what was inside before, and the moment after which the network drops the call. Until the letter shows it or that moment has passed, no tab offers to pay again, and only one tab at a time can sign or send anything.

## The clock

drand quicknet, chain `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`: a round every 3 seconds since August 23, 2023, scheme `bls-unchained-g1-rfc9380`. A moment becomes the first round signed at or after it, so a letter opens at most three seconds late and never early.

The site asks four public relays, one after the other. A relay cannot lie: tlock-js checks every signature against the public key, and so does the contract.

## Choices we would make again

- **No accounts.** The link is the whole access, and a connected wallet changes nothing about that. That makes losing it final, and the site says so before and after sealing.
- **The link seals the money too.** One secret to hand over instead of two.
- **Titles of public letters are plain text.** A prediction is worth something only if everyone can see today that it exists.
- **The link is saved before the letter leaves.** If the page closes while a letter is being sealed, the site finds it again by its fingerprint.
- **Refusals name their reason.** Each error of the contract has its own number and its own sentence on the site.
