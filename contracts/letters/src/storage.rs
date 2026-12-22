//! What the contract remembers, and for how long.
//!
//! The network keeps an entry at hand for as long as its rent is paid. After
//! that the entry is archived, not deleted: whoever needs it brings it back and
//! pays for that. A letter may wait for decades, so this is its normal life.
//! `keep` lets anyone pay ahead.

use soroban_sdk::{contracttype, Address, BytesN, Env};

use crate::{errors::Error, types::Letter};

/// A ledger closes about every 5 seconds.
const DAY: u32 = 24 * 60 * 60 / 5;
/// Entries are paid for this far ahead.
const KEEP_FOR: u32 = 30 * DAY;
/// Below this an entry is extended again.
const EXTEND_BELOW: u32 = 20 * DAY;

#[contracttype]
#[derive(Clone)]
enum Key {
    /// How many letters exist. Kept with the contract instance, like the token.
    Count,
    Token,
    Letter(u32),
    /// The clock's signature for a round, shared by all letters of that round.
    Signature(u64),
}

pub fn set_token(env: &Env, token: &Address) {
    env.storage().instance().set(&Key::Token, token);
}

pub fn token(env: &Env) -> Address {
    env.storage().instance().get(&Key::Token).unwrap()
}

pub fn count(env: &Env) -> u32 {
    env.storage()
        .instance()
        .get(&Key::Count)
        .unwrap_or_default()
}

/// Stores a new letter under the next free id and returns that id.
pub fn add(env: &Env, letter: &Letter) -> Result<u32, Error> {
    let id = count(env);
    let next = id.checked_add(1).ok_or(Error::Overflow)?;
    env.storage().instance().set(&Key::Count, &next);
    save(env, id, letter);
    Ok(id)
}

pub fn letter(env: &Env, id: u32) -> Result<Letter, Error> {
    env.storage()
        .persistent()
        .get(&Key::Letter(id))
        .ok_or(Error::NoSuchLetter)
}

pub fn save(env: &Env, id: u32, letter: &Letter) {
    env.storage().persistent().set(&Key::Letter(id), letter);
    keep(env, id);
}

pub fn signature(env: &Env, round: u64) -> Option<BytesN<96>> {
    env.storage().persistent().get(&Key::Signature(round))
}

pub fn save_signature(env: &Env, round: u64, signature: &BytesN<96>) {
    let key = Key::Signature(round);
    env.storage().persistent().set(&key, signature);
    env.storage()
        .persistent()
        .extend_ttl(&key, EXTEND_BELOW, KEEP_FOR);
}

/// Pays ahead for a letter and for the contract's own entry.
pub fn keep(env: &Env, id: u32) {
    env.storage()
        .persistent()
        .extend_ttl(&Key::Letter(id), EXTEND_BELOW, KEEP_FOR);
    env.deployer().extend_ttl_for_contract_instance(
        env.current_contract_address(),
        EXTEND_BELOW,
        KEEP_FOR,
    );
}
