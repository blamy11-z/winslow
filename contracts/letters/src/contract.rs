//! The entry points. State is saved before money leaves the contract. Money
//! coming in is the other way round: it is recorded only after it has arrived.

use soroban_sdk::{contract, contractimpl, xdr::ToXdr, Address, Bytes, BytesN, Env, IntoVal};

use crate::{
    clock,
    errors::Error,
    events, storage,
    types::{Letter, Readers, Sealing},
    vault,
};

/// Under the 132,096 bytes the network takes in one transaction.
const MAX_BYTES: u32 = 120_000;
const MAX_TITLE_BYTES: u32 = 80;
const YEAR: u64 = 365 * 24 * 60 * 60;
const MAX_WAIT: u64 = 100 * YEAR;
/// Money nobody has asked for returns to the writer this long after the day.
const UNCLAIMED_AFTER: u64 = YEAR;

#[contract]
pub struct Letters;

#[contractimpl]
impl Letters {
    /// `token` is what money in letters is counted in. It never changes.
    pub fn __constructor(env: Env, token: Address) {
        storage::set_token(&env, &token);
    }

    /// Seals a letter and returns its id. Signed by the writer.
    ///
    /// `content` is the encrypted letter. It is not stored: it is part of this
    /// call, and so of the ledger's history. The contract keeps its fingerprint
    /// and the ledger to look in. The writer signs that fingerprint: signing the
    /// content itself would put a second copy of it into the transaction.
    pub fn seal(env: Env, from: Address, sealing: Sealing, content: Bytes) -> Result<u32, Error> {
        let hash = env.crypto().sha256(&content).to_bytes();
        from.require_auth_for_args((sealing.clone(), hash.clone()).into_val(&env));
        let now = env.ledger().timestamp();
        let opens_at = clock::time_of(sealing.round).ok_or(Error::BadDay)?;
        if opens_at <= now || opens_at - now > MAX_WAIT {
            return Err(Error::BadDay);
        }
        if content.is_empty() || content.len() > MAX_BYTES {
            return Err(Error::BadSize);
        }
        if let Readers::Everyone(public) = &sealing.readers {
            if public.title.is_empty() || public.title.len() > MAX_TITLE_BYTES {
                return Err(Error::BadTitle);
            }
        }
        let letter = storage::add(
            &env,
            &Letter {
                from: from.clone(),
                ledger: env.ledger().sequence(),
                sealed_at: now,
                hash,
                sealing,
                amount: 0,
                gifts: 0,
                taken: false,
            },
        )?;
        events::Sealed {
            letter,
            from,
            opens_at,
        }
        .publish(&env);
        Ok(letter)
    }

    /// Puts money into a letter. Anyone can, until it is taken out.
    pub fn give(env: Env, letter: u32, from: Address, amount: i128) -> Result<(), Error> {
        from.require_auth();
        if amount <= 0 {
            return Err(Error::BadAmount);
        }
        let mut kept = storage::letter(&env, letter)?;
        if kept.sealing.readers != Readers::Link {
            return Err(Error::PublicLetter);
        }
        if kept.taken {
            return Err(Error::AlreadyTaken);
        }
        kept.amount = kept.amount.checked_add(amount).ok_or(Error::Overflow)?;
        kept.gifts = kept.gifts.checked_add(1).ok_or(Error::Overflow)?;
        vault::receive(&env, &storage::token(&env), &from, amount)?;
        storage::save(&env, letter, &kept);
        events::Gave {
            letter,
            from,
            amount,
        }
        .publish(&env);
        Ok(())
    }

    /// Stores the clock's signature for a round, after checking it. Needs no
    /// signature of its own and can be repeated: there is only one right answer,
    /// and it does not exist before the round's second has come.
    pub fn strike(env: Env, round: u64, signature: BytesN<96>) -> Result<(), Error> {
        if storage::signature(&env, round).is_some() {
            return Ok(());
        }
        if clock::time_of(round).is_none() || !clock::signed(&env, round, &signature) {
            return Err(Error::BadSignature);
        }
        storage::save_signature(&env, round, &signature);
        events::Struck { round }.publish(&env);
        Ok(())
    }

    /// Pays the money of an opened letter to `to`. `proof` is a signature of
    /// `take_message` with the key from the letter's link. Anyone can send the
    /// call, so whoever gets a letter needs no money of their own.
    pub fn take(env: Env, letter: u32, to: Address, proof: BytesN<64>) -> Result<i128, Error> {
        let kept = storage::letter(&env, letter)?;
        if env.ledger().timestamp() < opens_at(&kept) {
            return Err(Error::TooEarly);
        }
        let message = take_message(&env, letter, &to);
        env.crypto()
            .ed25519_verify(&kept.sealing.claim_key, &message, &proof);
        let amount = pay_out(&env, letter, kept, &to)?;
        events::Took { letter, to, amount }.publish(&env);
        Ok(amount)
    }

    /// Sends money that nobody took within a year of the day back to the writer.
    /// Needs no signature: it has only one place to go.
    pub fn give_back(env: Env, letter: u32) -> Result<i128, Error> {
        let kept = storage::letter(&env, letter)?;
        if env.ledger().timestamp() < opens_at(&kept).saturating_add(UNCLAIMED_AFTER) {
            return Err(Error::NotUnclaimed);
        }
        let to = kept.from.clone();
        let amount = pay_out(&env, letter, kept, &to)?;
        events::Returned { letter, to, amount }.publish(&env);
        Ok(amount)
    }

    /// Pays the rent of a letter's entry a month ahead. Anyone can.
    pub fn keep(env: Env, letter: u32) -> Result<(), Error> {
        storage::letter(&env, letter)?;
        storage::keep(&env, letter);
        Ok(())
    }

    /// What the contract knows about a letter.
    pub fn letter(env: Env, letter: u32) -> Result<Letter, Error> {
        storage::letter(&env, letter)
    }

    /// The clock's signature for a round, if someone has brought it.
    pub fn signature(env: Env, round: u64) -> Option<BytesN<96>> {
        storage::signature(&env, round)
    }

    /// How many letters exist. Their ids are `0..count`.
    pub fn count(env: Env) -> u32 {
        storage::count(&env)
    }

    /// What money in letters is counted in.
    pub fn token(env: Env) -> Address {
        storage::token(&env)
    }
}

/// A letter with a round out of range is never sealed.
fn opens_at(letter: &Letter) -> u64 {
    clock::time_of(letter.sealing.round).unwrap_or(u64::MAX)
}

/// Marks the money as taken, saves that, and only then pays.
fn pay_out(env: &Env, id: u32, mut letter: Letter, to: &Address) -> Result<i128, Error> {
    if letter.taken {
        return Err(Error::AlreadyTaken);
    }
    if letter.amount == 0 {
        return Err(Error::NoMoney);
    }
    let amount = letter.amount;
    letter.amount = 0;
    letter.taken = true;
    storage::save(env, id, &letter);
    vault::pay(env, &storage::token(env), to, amount)?;
    Ok(amount)
}

/// What has to be signed to take the money: this contract, this letter and this
/// receiver, so that a proof seen on the way cannot be used for anyone else.
pub fn take_message(env: &Env, letter: u32, to: &Address) -> Bytes {
    let mut message = Bytes::from_slice(env, b"winslow take");
    message.append(&env.current_contract_address().to_xdr(env));
    message.extend_from_array(&letter.to_be_bytes());
    message.append(&to.to_xdr(env));
    message
}
