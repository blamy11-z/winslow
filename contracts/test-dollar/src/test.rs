extern crate std;

use soroban_sdk::{
    testutils::{
        Address as _, EnvTestConfig, Events as _, Ledger as _, MockAuth, MockAuthInvoke,
        MuxedAddress as _,
    },
    Address, Env, Event as _, IntoVal, MuxedAddress, String,
};

use crate::{Error, Mint, TestDollar, TestDollarClient, Transfer, MAX_MINT, ONE_DOLLAR};

fn setup() -> (Env, TestDollarClient<'static>, Address, Address) {
    let env = Env::new_with_config(EnvTestConfig {
        capture_snapshot_at_drop: false,
    });
    let client = TestDollarClient::new(&env, &env.register(TestDollar, ()));
    let (alice, bob) = (Address::generate(&env), Address::generate(&env));
    (env, client, alice, bob)
}

/// The code a call failed with. Works for functions that panic with an error.
fn code<T, E>(result: Result<T, Result<soroban_sdk::Error, E>>) -> Option<u32> {
    result.err()?.ok().map(|error| error.get_code())
}

#[test]
fn looks_like_a_seven_decimal_dollar() {
    let (env, dollar, ..) = setup();
    assert_eq!(dollar.decimals(), 7);
    assert_eq!(dollar.name(), String::from_str(&env, "Test Dollar"));
    assert_eq!(dollar.symbol(), String::from_str(&env, "TESTUSD"));
}

#[test]
fn anyone_can_mint_up_to_the_cap() {
    let (env, dollar, alice, _) = setup();
    dollar.mint_test(&alice, &MAX_MINT);
    assert!(env.auths().is_empty());
    let minted = Mint {
        to: alice.clone(),
        amount: MAX_MINT,
    };
    assert_eq!(env.events().all(), [minted.to_xdr(&env, &dollar.address)]);
    assert_eq!(dollar.balance(&alice), 10_000 * ONE_DOLLAR);

    let too_much = dollar.try_mint_test(&alice, &(MAX_MINT + 1));
    assert_eq!(code(too_much), Some(Error::MintTooLarge as u32));
    let negative = dollar.try_mint_test(&alice, &-1);
    assert_eq!(code(negative), Some(Error::NegativeAmount as u32));
    assert_eq!(dollar.balance(&alice), MAX_MINT);
}

#[test]
fn transfer_moves_exactly_the_amount() {
    let (env, dollar, alice, bob) = setup();
    env.mock_all_auths();
    dollar.mint_test(&alice, &100);
    dollar.transfer(&alice, &bob, &30);
    let sent = Transfer {
        from: alice.clone(),
        to: bob.clone(),
        to_muxed_id: None,
        amount: 30,
    };
    assert_eq!(env.events().all(), [sent.to_xdr(&env, &dollar.address)]);
    assert_eq!((dollar.balance(&alice), dollar.balance(&bob)), (70, 30));

    let too_much = dollar.try_transfer(&alice, &bob, &71);
    assert_eq!(code(too_much), Some(Error::NotEnoughBalance as u32));
    let negative = dollar.try_transfer(&alice, &bob, &-1);
    assert_eq!(code(negative), Some(Error::NegativeAmount as u32));
    dollar.transfer(&alice, &alice, &70);
    assert_eq!((dollar.balance(&alice), dollar.balance(&bob)), (70, 30));
}

#[test]
fn transfer_to_a_muxed_address_reports_its_id() {
    let (env, dollar, alice, bob) = setup();
    env.mock_all_auths();
    dollar.mint_test(&alice, &100);
    dollar.transfer(&alice, MuxedAddress::new(bob.clone(), 7), &10);
    let sent = Transfer {
        from: alice,
        to: bob.clone(),
        to_muxed_id: Some(7),
        amount: 10,
    };
    assert_eq!(env.events().all(), [sent.to_xdr(&env, &dollar.address)]);
    assert_eq!(dollar.balance(&bob), 10);
}

#[test]
fn only_the_owner_can_send() {
    let (env, dollar, alice, bob) = setup();
    dollar.mint_test(&alice, &100);
    let transfer = MockAuthInvoke {
        contract: &dollar.address,
        fn_name: "transfer",
        args: (&alice, &bob, 10_i128).into_val(&env),
        sub_invokes: &[],
    };
    env.mock_auths(&[MockAuth {
        address: &bob,
        invoke: &transfer,
    }]);
    assert!(dollar.try_transfer(&alice, &bob, &10).is_err());
    assert_eq!(dollar.balance(&alice), 100);
    env.mock_auths(&[MockAuth {
        address: &alice,
        invoke: &transfer,
    }]);
    dollar.transfer(&alice, &bob, &10);
    assert_eq!(dollar.balance(&bob), 10);
}

#[test]
fn allowance_is_spent_and_expires() {
    let (env, dollar, alice, bob) = setup();
    env.mock_all_auths();
    let shop = Address::generate(&env);
    dollar.mint_test(&alice, &100);
    assert_eq!(dollar.allowance(&alice, &shop), 0);
    let nothing_allowed = dollar.try_transfer_from(&shop, &alice, &bob, &1);
    assert_eq!(
        code(nothing_allowed),
        Some(Error::NotEnoughAllowance as u32)
    );

    env.ledger().set_sequence_number(1_000);
    dollar.approve(&alice, &shop, &50, &1_100);
    dollar.transfer_from(&shop, &alice, &bob, &20);
    dollar.burn_from(&shop, &alice, &5);
    assert_eq!(dollar.allowance(&alice, &shop), 25);
    assert_eq!((dollar.balance(&alice), dollar.balance(&bob)), (75, 20));
    let over = dollar.try_transfer_from(&shop, &alice, &bob, &26);
    assert_eq!(code(over), Some(Error::NotEnoughAllowance as u32));

    env.ledger().set_sequence_number(1_101);
    assert_eq!(dollar.allowance(&alice, &shop), 0);
    let expired = dollar.try_burn_from(&shop, &alice, &1);
    assert_eq!(code(expired), Some(Error::NotEnoughAllowance as u32));
    let past = dollar.try_approve(&alice, &shop, &1, &1_100);
    assert_eq!(code(past), Some(Error::AllowanceInThePast as u32));
    dollar.approve(&alice, &shop, &0, &0);
}

#[test]
fn burn_destroys_the_senders_dollars() {
    let (env, dollar, alice, _) = setup();
    env.mock_all_auths();
    dollar.mint_test(&alice, &100);
    dollar.burn(&alice, &40);
    assert_eq!(dollar.balance(&alice), 60);
    let too_much = dollar.try_burn(&alice, &61);
    assert_eq!(code(too_much), Some(Error::NotEnoughBalance as u32));
}
