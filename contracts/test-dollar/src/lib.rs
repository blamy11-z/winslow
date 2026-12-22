//! Test Dollar: a stand-in for USDC, for the Stellar test network only.
//!
//! Anyone can create any number of these with [`mint_test`], so they are worth
//! nothing. They exist so that a visitor can put money in a letter without
//! first finding test USDC. The letters contract does not know about this token:
//! it takes its token as a parameter and works with real USDC, or
//! any other SEP-41 token, in the same way.
//!
//! Apart from `mint_test` this is a plain SEP-41 token with 7 decimals, like
//! USDC on Stellar. It has no owner, no fees, no freezing and no upgrades.
//!
//! [`mint_test`]: TestDollar::mint_test
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    token::TokenInterface, Address, Env, MuxedAddress, String,
};

#[cfg(test)]
mod test;

const DECIMALS: u32 = 7;
const ONE_DOLLAR: i128 = 10_i128.pow(DECIMALS);
/// Most that one `mint_test` call creates. High enough for any demo, and low
/// enough that the numbers on a page keep looking like money.
pub const MAX_MINT: i128 = 10_000 * ONE_DOLLAR;

/// A ledger closes about every 5 seconds.
const DAY: u32 = 24 * 60 * 60 / 5;
/// Balances are kept alive this long after their last change, and extended only
/// once they fall below the second number. An archived balance is not lost: the
/// next transfer brings it back.
const KEEP_FOR: u32 = 30 * DAY;
const EXTEND_BELOW: u32 = 20 * DAY;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// Amounts cannot be negative.
    NegativeAmount = 1,
    /// The sender does not have this much.
    NotEnoughBalance = 2,
    /// The spender was not allowed to use this much.
    NotEnoughAllowance = 3,
    /// An allowance cannot end in the past.
    AllowanceInThePast = 4,
    /// `mint_test` creates at most 10,000 dollars per call.
    MintTooLarge = 5,
    /// The balance would leave the range of its type.
    Overflow = 6,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Balance(Address),
    /// Owner, spender.
    Allowance(Address, Address),
}

#[contracttype]
#[derive(Clone)]
struct Allowance {
    amount: i128,
    live_until_ledger: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Mint {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Transfer {
    #[topic]
    pub from: Address,
    #[topic]
    pub to: Address,
    pub to_muxed_id: Option<u64>,
    pub amount: i128,
}

#[contractevent(data_format = "vec")]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Approve {
    #[topic]
    pub from: Address,
    #[topic]
    pub spender: Address,
    pub amount: i128,
    pub live_until_ledger: u32,
}

#[contractevent(data_format = "single-value")]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Burn {
    #[topic]
    pub from: Address,
    pub amount: i128,
}

#[contract]
pub struct TestDollar;

#[contractimpl]
impl TestDollar {
    /// Gives `to` up to 10,000 test dollars out of nothing. Open to everyone and
    /// needs no signature: this token is for trying things out.
    pub fn mint_test(env: Env, to: Address, amount: i128) {
        if amount > MAX_MINT {
            panic_with_error!(&env, Error::MintTooLarge);
        }
        deposit(&env, &to, amount);
        Mint { to, amount }.publish(&env);
    }
}

#[contractimpl]
impl TokenInterface for TestDollar {
    fn allowance(env: Env, from: Address, spender: Address) -> i128 {
        live_allowance(&env, &Key::Allowance(from, spender)).map_or(0, |allowance| allowance.amount)
    }

    fn approve(env: Env, from: Address, spender: Address, amount: i128, live_until_ledger: u32) {
        from.require_auth();
        require_not_negative(&env, amount);
        let live_for = live_until_ledger.checked_sub(env.ledger().sequence());
        if live_for.is_none() && amount > 0 {
            panic_with_error!(&env, Error::AllowanceInThePast);
        }
        let key = Key::Allowance(from.clone(), spender.clone());
        let allowance = Allowance {
            amount,
            live_until_ledger,
        };
        env.storage().temporary().set(&key, &allowance);
        if let Some(live_for) = live_for {
            env.storage()
                .temporary()
                .extend_ttl(&key, live_for, live_for);
        }
        Approve {
            from,
            spender,
            amount,
            live_until_ledger,
        }
        .publish(&env);
    }

    fn balance(env: Env, id: Address) -> i128 {
        balance_of(&env, &Key::Balance(id))
    }

    fn transfer(env: Env, from: Address, to: MuxedAddress, amount: i128) {
        from.require_auth();
        move_dollars(&env, from, to.address(), to.id(), amount);
    }

    fn transfer_from(env: Env, spender: Address, from: Address, to: Address, amount: i128) {
        spender.require_auth();
        spend_allowance(&env, &from, &spender, amount);
        move_dollars(&env, from, to, None, amount);
    }

    fn burn(env: Env, from: Address, amount: i128) {
        from.require_auth();
        withdraw(&env, &from, amount);
        Burn { from, amount }.publish(&env);
    }

    fn burn_from(env: Env, spender: Address, from: Address, amount: i128) {
        spender.require_auth();
        spend_allowance(&env, &from, &spender, amount);
        withdraw(&env, &from, amount);
        Burn { from, amount }.publish(&env);
    }

    fn decimals(_env: Env) -> u32 {
        DECIMALS
    }

    fn name(env: Env) -> String {
        String::from_str(&env, "Test Dollar")
    }

    fn symbol(env: Env) -> String {
        String::from_str(&env, "TESTUSD")
    }
}

fn move_dollars(env: &Env, from: Address, to: Address, to_muxed_id: Option<u64>, amount: i128) {
    withdraw(env, &from, amount);
    deposit(env, &to, amount);
    Transfer {
        from,
        to,
        to_muxed_id,
        amount,
    }
    .publish(env);
}

fn deposit(env: &Env, to: &Address, amount: i128) {
    require_not_negative(env, amount);
    let key = Key::Balance(to.clone());
    match balance_of(env, &key).checked_add(amount) {
        Some(balance) => save_balance(env, &key, balance),
        None => panic_with_error!(env, Error::Overflow),
    }
}

fn withdraw(env: &Env, from: &Address, amount: i128) {
    require_not_negative(env, amount);
    let key = Key::Balance(from.clone());
    let balance = balance_of(env, &key);
    if balance < amount {
        panic_with_error!(env, Error::NotEnoughBalance);
    }
    save_balance(env, &key, balance - amount);
}

fn balance_of(env: &Env, key: &Key) -> i128 {
    env.storage().persistent().get(key).unwrap_or(0)
}

fn save_balance(env: &Env, key: &Key, balance: i128) {
    let storage = env.storage();
    storage.persistent().set(key, &balance);
    storage.persistent().extend_ttl(key, EXTEND_BELOW, KEEP_FOR);
    // Without the code: its rent would cost a visitor more than they have.
    env.deployer().extend_ttl_for_contract_instance(
        env.current_contract_address(),
        EXTEND_BELOW,
        KEEP_FOR,
    );
}

fn live_allowance(env: &Env, key: &Key) -> Option<Allowance> {
    let stored: Option<Allowance> = env.storage().temporary().get(key);
    stored.filter(|allowance| allowance.live_until_ledger >= env.ledger().sequence())
}

fn spend_allowance(env: &Env, from: &Address, spender: &Address, amount: i128) {
    require_not_negative(env, amount);
    let key = Key::Allowance(from.clone(), spender.clone());
    match live_allowance(env, &key) {
        Some(mut allowance) if allowance.amount >= amount => {
            allowance.amount -= amount;
            env.storage().temporary().set(&key, &allowance);
        }
        // Spending nothing needs no allowance.
        _ if amount == 0 => {}
        _ => panic_with_error!(env, Error::NotEnoughAllowance),
    }
}

fn require_not_negative(env: &Env, amount: i128) {
    if amount < 0 {
        panic_with_error!(env, Error::NegativeAmount);
    }
}
