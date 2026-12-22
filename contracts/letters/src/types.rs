//! What a letter is made of. Field names are part of the public interface.

use soroban_sdk::{contracttype, Address, BytesN, String};

/// What the writer decides when sealing.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sealing {
    /// The round of the clock that opens the letter. See `clock::time_of`.
    pub round: u64,
    /// Ed25519 public key made from the letter's link. Whoever has the link can
    /// sign for it, and that is who gets the money.
    pub claim_key: BytesN<32>,
    pub readers: Readers,
}

/// Who can read the letter once its day has come.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Readers {
    /// Whoever has the link.
    Link,
    Everyone(Public),
}

/// What a public letter gives away before its day.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Public {
    pub title: String,
    /// The secret that is otherwise only in the link. It opens the first lock
    /// for everyone, and it also gives everyone the right to the money, which is
    /// why public letters cannot hold any.
    pub secret: BytesN<16>,
}

/// Everything the contract keeps about a letter.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Letter {
    pub from: Address,
    /// The ledger whose history holds the encrypted letter.
    pub ledger: u32,
    /// Unix seconds, by the clock of that ledger.
    pub sealed_at: u64,
    /// SHA-256 of the encrypted letter.
    pub hash: BytesN<32>,
    pub sealing: Sealing,
    /// Money inside. Drops to 0 when it is taken out.
    pub amount: i128,
    /// How many times someone put money in.
    pub gifts: u32,
    pub taken: bool,
}
