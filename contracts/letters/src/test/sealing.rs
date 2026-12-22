use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    Address, BytesN, IntoVal, String,
};

use super::{World, DOLLAR, NOW, OPENS, ROUND, YEAR};
use crate::{clock, Error, Public, Readers};

#[test]
fn a_sealed_letter_can_be_found_and_checked() {
    let w = World::new();
    let id = w.seal();
    let letter = w.letters.letter(&id);
    assert_eq!(letter.from, w.writer);
    assert_eq!((letter.sealed_at, letter.ledger), (NOW, 1_000_000));
    assert_eq!(
        letter.hash,
        w.env.crypto().sha256(&w.bytes(9, 100)).to_bytes()
    );
    assert_eq!(letter.sealing, w.sealing());
    assert_eq!((letter.amount, letter.gifts, letter.taken), (0, 0, false));
    assert_eq!((w.seal(), w.letters.count()), (1, 2));
    assert_eq!(w.letters.token(), w.usd.address);
}

#[test]
fn the_day_must_be_ahead_but_not_a_lifetime_ahead() {
    let w = World::new();
    let try_round = |round: u64| {
        let mut sealing = w.sealing();
        sealing.round = round;
        w.letters
            .try_seal(&w.writer, &sealing, &w.bytes(9, 100))
            .map(|_| ())
    };
    let far = (NOW + 100 * YEAR - clock::GENESIS) / clock::PERIOD + 1;
    w.at(OPENS);
    assert_eq!(try_round(ROUND), Err(Ok(Error::BadDay)));
    assert_eq!(try_round(ROUND + 1), Ok(()));
    w.at(NOW);
    assert_eq!(try_round(far), Ok(()));
    for round in [0, far + 1, u64::MAX] {
        assert_eq!(try_round(round), Err(Ok(Error::BadDay)));
    }
}

#[test]
fn letters_of_the_wrong_size_are_refused() {
    let w = World::new();
    let try_size = |size: usize| {
        w.letters
            .try_seal(&w.writer, &w.sealing(), &w.bytes(3, size))
            .map(|_| ())
    };
    assert_eq!(try_size(120_000), Ok(()));
    assert_eq!(try_size(0), Err(Ok(Error::BadSize)));
    assert_eq!(try_size(120_001), Err(Ok(Error::BadSize)));
}

#[test]
fn a_public_letter_has_a_title_and_never_any_money() {
    let w = World::new();
    let try_title = |length: usize| {
        let mut sealing = w.sealing();
        sealing.readers = Readers::Everyone(Public {
            title: String::from_str(&w.env, &"a".repeat(length)),
            secret: BytesN::from_array(&w.env, &[5; 16]),
        });
        w.letters.try_seal(&w.writer, &sealing, &w.bytes(9, 100))
    };
    for length in [0, 81] {
        assert_eq!(try_title(length).map(|_| ()), Err(Ok(Error::BadTitle)));
    }
    let id = try_title(80).unwrap().unwrap();
    assert_eq!(
        w.letters.try_give(&id, &w.someone(), &DOLLAR),
        Err(Ok(Error::PublicLetter))
    );
}

#[test]
fn only_the_writer_can_seal_in_their_name_and_only_the_giver_can_give() {
    let w = World::new();
    let id = w.seal();
    let giver = w.someone();
    let stranger = Address::generate(&w.env);
    let give_signed_by = |who: &Address| {
        w.letters
            .mock_auths(&[MockAuth {
                address: who,
                invoke: &MockAuthInvoke {
                    contract: &w.letters.address,
                    fn_name: "give",
                    args: (id, giver.clone(), DOLLAR).into_val(&w.env),
                    sub_invokes: &[MockAuthInvoke {
                        contract: &w.usd.address,
                        fn_name: "transfer",
                        args: (giver.clone(), w.letters.address.clone(), DOLLAR).into_val(&w.env),
                        sub_invokes: &[],
                    }],
                },
            }])
            .try_give(&id, &giver, &DOLLAR)
            .is_ok()
    };
    assert!(!give_signed_by(&stranger));
    assert!(give_signed_by(&giver));

    let seal_signed_for = |size: usize| {
        let signed = w.env.crypto().sha256(&w.bytes(9, 100)).to_bytes();
        w.letters
            .mock_auths(&[MockAuth {
                address: &w.writer,
                invoke: &MockAuthInvoke {
                    contract: &w.letters.address,
                    fn_name: "seal",
                    args: (w.sealing(), signed).into_val(&w.env),
                    sub_invokes: &[],
                },
            }])
            .try_seal(&w.writer, &w.sealing(), &w.bytes(9, size))
            .is_ok()
    };
    assert!(seal_signed_for(100));
    assert!(!seal_signed_for(101));

    w.env.set_auths(&[]);
    assert!(w
        .letters
        .try_seal(&w.writer, &w.sealing(), &w.bytes(9, 100))
        .is_err());
}

#[test]
fn asking_for_a_letter_that_does_not_exist() {
    let w = World::new();
    assert_eq!(w.letters.try_letter(&0), Err(Ok(Error::NoSuchLetter)));
    assert_eq!(w.letters.try_keep(&0), Err(Ok(Error::NoSuchLetter)));
}
