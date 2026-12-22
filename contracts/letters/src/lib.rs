//! Letters that open on a day, not before.
//!
//! A letter is encrypted in the browser of whoever writes it, with two locks.
//! The first needs the link the letter was given to someone with. The second
//! needs a signature that a public clock, the drand network, makes only at the
//! chosen moment.
//!
//! The encrypted letter travels inside the call that seals it, and calls stay in
//! the history of the ledger for good. Storing it as state instead would mean
//! paying rent on it for decades. What the contract does store is small: where
//! in history the letter is, its fingerprint, its day, and the money in it. When
//! the day comes it also keeps the clock's signature, after checking it, so the
//! letter can still be read when the clock itself is long gone.
//!
//! There is no admin, no upgrade function and no fee. Nobody can open a letter
//! early, take it back or move its money, whoever wrote it included.
//!
//! Where to look:
//! - `contract`: the entry points, in the order a letter lives through them.
//! - `clock`: the drand network: which signature belongs to which second.
//! - `vault`: the only code that calls a token.
//! - `storage`, `types`, `events`, `errors`: what is kept and announced.
#![no_std]

mod clock;
mod contract;
mod errors;
mod events;
mod storage;
mod types;
mod vault;

#[cfg(test)]
extern crate std;
#[cfg(test)]
mod test;

pub use contract::{Letters, LettersClient};
pub use errors::Error;
pub use types::{Letter, Public, Readers, Sealing};
