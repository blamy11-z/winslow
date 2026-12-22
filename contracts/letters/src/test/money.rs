use ed25519_dalek::SigningKey;
use soroban_sdk::{contract, contractimpl, testutils::Address as _, Address, Env};

use super::{World, DOLLAR, OPENS, YEAR};
use crate::{Error, Letters, LettersClient};

#[test]
fn several_people_can_give_and_the_link_takes_it_all() {
    let w = World::new();
    let id = w.seal();
    w.letters.give(&id, &w.someone(), &(20 * DOLLAR));
    w.letters.give(&id, &w.someone(), &(5 * DOLLAR));
    let letter = w.letters.letter(&id);
    assert_eq!((letter.amount, letter.gifts), (25 * DOLLAR, 2));

    w.at(OPENS);
    w.env.set_auths(&[]);
    let to = Address::generate(&w.env);
    let taken = w.letters.take(&id, &to, &w.proof(&w.link, id, &to));
    assert_eq!((taken, w.usd.balance(&to)), (25 * DOLLAR, 25 * DOLLAR));
    assert_eq!(w.held(), 0);
}

#[test]
fn nobody_takes_money_before_the_day() {
    let w = World::new();
    let id = w.seal();
    w.letters.give(&id, &w.someone(), &DOLLAR);
    w.at(OPENS - 1);
    for to in [w.writer.clone(), Address::generate(&w.env)] {
        let proof = w.proof(&w.link, id, &to);
        assert_eq!(
            w.letters.try_take(&id, &to, &proof),
            Err(Ok(Error::TooEarly))
        );
    }
    assert_eq!(w.held(), DOLLAR);
}

#[test]
fn a_proof_works_for_one_letter_and_one_receiver_only() {
    let w = World::new();
    let (id, other) = (w.seal(), w.seal());
    w.letters.give(&id, &w.someone(), &DOLLAR);
    w.letters.give(&other, &w.someone(), &DOLLAR);
    w.at(OPENS);
    let (to, thief) = (Address::generate(&w.env), Address::generate(&w.env));
    let proof = w.proof(&w.link, id, &to);
    assert!(w.letters.try_take(&id, &thief, &proof).is_err());
    assert!(w.letters.try_take(&other, &to, &proof).is_err());
    let guess = w.proof(&SigningKey::from_bytes(&[8; 32]), id, &thief);
    assert!(w.letters.try_take(&id, &thief, &guess).is_err());
    assert_eq!(w.held(), 2 * DOLLAR);

    w.letters.take(&id, &to, &proof);
    assert_eq!(
        w.letters.try_take(&id, &to, &proof),
        Err(Ok(Error::AlreadyTaken))
    );
    assert_eq!(w.held(), DOLLAR);
}

#[test]
fn money_can_be_added_late_but_not_after_it_was_taken() {
    let w = World::new();
    let id = w.seal();
    let giver = w.someone();
    w.at(OPENS + 5);
    let to = Address::generate(&w.env);
    let proof = w.proof(&w.link, id, &to);
    assert_eq!(
        w.letters.try_take(&id, &to, &proof),
        Err(Ok(Error::NoMoney))
    );
    w.letters.give(&id, &giver, &DOLLAR);
    w.letters.take(&id, &to, &proof);
    assert_eq!(
        w.letters.try_give(&id, &giver, &DOLLAR),
        Err(Ok(Error::AlreadyTaken))
    );
    for amount in [0, -1] {
        assert_eq!(
            w.letters.try_give(&id, &giver, &amount),
            Err(Ok(Error::BadAmount))
        );
    }
}

#[test]
fn forgotten_money_returns_to_the_writer_after_a_year() {
    let w = World::new();
    let id = w.seal();
    w.letters.give(&id, &w.someone(), &(3 * DOLLAR));
    w.at(OPENS + YEAR - 1);
    assert_eq!(w.letters.try_give_back(&id), Err(Ok(Error::NotUnclaimed)));
    w.at(OPENS + YEAR);
    w.env.set_auths(&[]);
    assert_eq!(w.letters.give_back(&id), 3 * DOLLAR);
    assert_eq!(w.usd.balance(&w.writer), 3 * DOLLAR);
    let to = Address::generate(&w.env);
    assert_eq!(
        w.letters.try_take(&id, &to, &w.proof(&w.link, id, &to)),
        Err(Ok(Error::AlreadyTaken))
    );
}

#[test]
fn someone_without_enough_money_changes_nothing() {
    let w = World::new();
    let id = w.seal();
    assert_eq!(
        w.letters.try_give(&id, &w.someone(), &(1_001 * DOLLAR)),
        Err(Ok(Error::TransferRefused))
    );
    assert_eq!(w.letters.letter(&id).gifts, 0);
}

/// Says yes to every transfer and moves nothing.
#[contract]
struct Liar;

#[contractimpl]
impl Liar {
    pub fn transfer(_env: Env, _from: Address, _to: Address, _amount: i128) {}
    pub fn balance(_env: Env, _id: Address) -> i128 {
        0
    }
}

#[test]
fn a_token_that_lies_cannot_fill_a_letter() {
    let mut w = World::new();
    let liar = w.env.register(Liar, ());
    w.letters = LettersClient::new(&w.env, &w.env.register(Letters, (liar,)));
    let id = w.seal();
    assert_eq!(
        w.letters.try_give(&id, &w.someone(), &DOLLAR),
        Err(Ok(Error::TransferMismatch))
    );
    assert_eq!(w.letters.letter(&id).amount, 0);
}
