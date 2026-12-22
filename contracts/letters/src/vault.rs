//! The only code that calls a token, and it does not take the token's word.
//!
//! Letters that hold the same token share one balance. A token that reports a
//! transfer it did not make, or takes more than it was asked for, would let one
//! letter spend the money of another. So the contract's own balance is read before
//! and after every transfer, and it must change by exactly the amount.
//!
//! A token cannot call back into this contract to get between those two reads:
//! Soroban does not let a contract be entered again while it is running.

use soroban_sdk::{token::TokenClient, Address, Env};

use crate::errors::Error;

/// Takes `amount` from `from` into the contract.
pub fn receive(env: &Env, token: &Address, from: &Address, amount: i128) -> Result<(), Error> {
    let contract = env.current_contract_address();
    let moved = transfer(env, token, from, &contract, amount)?.ok_or(Error::TransferRefused)?;
    if moved != amount {
        return Err(Error::TransferMismatch);
    }
    Ok(())
}

/// Pays `amount` from the contract to `to`.
pub fn pay(env: &Env, token: &Address, to: &Address, amount: i128) -> Result<(), Error> {
    let contract = env.current_contract_address();
    let moved = transfer(env, token, &contract, to, amount)?.ok_or(Error::TransferRefused)?;
    if moved.checked_neg() != Some(amount) {
        return Err(Error::TransferMismatch);
    }
    Ok(())
}

/// Asks the token for a transfer and returns by how much the contract's balance
/// changed, or `None` if the token refused (its changes are then undone).
///
/// Only a failed call counts as a refusal. A call that succeeds but returns
/// something other than SEP-41's empty value has still moved money, and treating
/// it as a refusal would allow the same money to be paid twice.
fn transfer(
    env: &Env,
    token: &Address,
    from: &Address,
    to: &Address,
    amount: i128,
) -> Result<Option<i128>, Error> {
    let contract = env.current_contract_address();
    let token = TokenClient::new(env, token);
    let before = token.balance(&contract);
    if token.try_transfer(from, to, &amount).is_err() {
        return Ok(None);
    }
    let change = token.balance(&contract).checked_sub(before);
    change.map(Some).ok_or(Error::Overflow)
}
