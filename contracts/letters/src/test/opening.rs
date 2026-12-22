//! The clock. The signature is the real one of drand's round 1000.

use soroban_sdk::{BytesN, Env};

use super::{World, ROUND};
use crate::{clock, Error};

const SIGNATURE: &str = "144679b9a59af2ec876b1a6b1ad52ea9b1615fc3982b19576350f93447cb1125e342b73a8dd2bacbe47e4b6b63ed5e3911f92e4521ef54f047b64b85fa98db2d46f0f44add1f60b93f8a0dbddd63b34f238657c2d93aed18b90bddd60a01b6d2";

fn signature(env: &Env, change: u8) -> BytesN<96> {
    let mut bytes = [0; 96];
    for (at, byte) in bytes.iter_mut().enumerate() {
        *byte = u8::from_str_radix(&SIGNATURE[at * 2..at * 2 + 2], 16).unwrap();
    }
    bytes[95] ^= change;
    BytesN::from_array(env, &bytes)
}

#[test]
fn rounds_and_seconds_match_the_real_clock() {
    // From api.drand.sh: round 1 was signed at the genesis time.
    assert_eq!(clock::time_of(1), Some(1_692_803_367));
    assert_eq!(clock::time_of(ROUND), Some(1_692_806_364));
    assert_eq!(clock::time_of(0), None);
    assert_eq!(clock::time_of(u64::MAX), None);
}

#[test]
fn the_real_signature_is_accepted_from_anyone_and_kept() {
    let w = World::new();
    w.env.set_auths(&[]);
    assert_eq!(w.letters.signature(&ROUND), None);
    w.letters.strike(&ROUND, &signature(&w.env, 0));
    assert_eq!(w.letters.signature(&ROUND), Some(signature(&w.env, 0)));
    // Again, and even with nonsense: the right one is already there and stays.
    w.letters.strike(&ROUND, &signature(&w.env, 1));
    assert_eq!(w.letters.signature(&ROUND), Some(signature(&w.env, 0)));
}

#[test]
fn a_signature_for_another_round_is_refused() {
    let w = World::new();
    for round in [ROUND - 1, ROUND + 1] {
        assert_eq!(
            w.letters.try_strike(&round, &signature(&w.env, 0)),
            Err(Ok(Error::BadSignature))
        );
        assert_eq!(w.letters.signature(&round), None);
    }
}

#[test]
fn bytes_that_are_no_signature_store_nothing() {
    let w = World::new();
    assert!(w.letters.try_strike(&ROUND, &signature(&w.env, 1)).is_err());
    // The point at infinity would satisfy a careless check of any message.
    let mut infinity = [0; 96];
    infinity[0] = 0x40;
    let infinity = BytesN::from_array(&w.env, &infinity);
    assert!(w.letters.try_strike(&ROUND, &infinity).is_err());
    assert_eq!(w.letters.signature(&ROUND), None);
}
