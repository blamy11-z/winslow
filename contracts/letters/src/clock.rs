//! The clock: drand's `quicknet`. Since August 2023 a group of independent
//! organizations has signed the number of the current round every three seconds.
//! Nobody has the signature of a round before its second has come, because no
//! single member can make it and the members only sign on time.
//!
//! These are the published parameters of that network. They never change: a new
//! key would be a new network with a new name.

use soroban_sdk::{
    crypto::bls12_381::{Bls12381G1Affine, Bls12381G2Affine},
    vec, Bytes, BytesN, Env,
};

/// When round 1 was signed, in Unix seconds.
pub const GENESIS: u64 = 1_692_803_367;
/// Seconds between two rounds.
pub const PERIOD: u64 = 3;

/// How drand turns a round number into a point on the curve (RFC 9380).
const DOMAIN: &[u8] = b"BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_";

/// The network's public key.
const PUBLIC_KEY: [u8; 192] = hex(
    b"03cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a01a714f2edb74119a2f2b0d5a7c75ba902d163700a61bc224ededd8e63aef7be1aaf8e93d7a9718b047ccddb3eb5d68b0e5db2b6bfbb01c867749cadffca88b36c24f3012ba09fc4d3022c5c37dce0f977d3adb5d183c7477c442b1f04515273",
);
/// The generator of the group the key is in.
const GENERATOR: [u8; 192] = hex(
    b"13e02b6052719f607dacd3a088274f65596bd0d09920b61ab5da61bbdc7f5049334cf11213945d57e5ac7d055d042b7e024aa2b2f08f0a91260805272dc51051c6e47ad4fa403b02b4510b647ae3d1770bac0326a805bbefd48056c8c121bdb80606c4a02ea734cc32acd2b02bc28b99cb3e287e85a763af267492ab572e99ab3f370d275cec1da1aaa9075ff05f79be0ce5d527727d6e118cc9cdc6da2e351aadfd9baa8cbdd3a76d429a695160d12c923ac9cc3baca289e193548608b82801",
);

/// The second at which `round` is signed, or `None` for a round out of range.
pub fn time_of(round: u64) -> Option<u64> {
    round
        .checked_sub(1)?
        .checked_mul(PERIOD)?
        .checked_add(GENESIS)
}

/// Whether `signature` is the one the network made for `round`.
///
/// Bytes that are not a point on the curve stop the call instead of returning
/// `false`; either way nothing is stored.
pub fn signed(env: &Env, round: u64, signature: &BytesN<96>) -> bool {
    let curve = env.crypto().bls12_381();
    let number = Bytes::from_array(env, &round.to_be_bytes());
    let message: Bytes = env.crypto().sha256(&number).into();
    let point = curve.hash_to_g1(&message, &Bytes::from_slice(env, DOMAIN));
    let signature = Bls12381G1Affine::from_bytes(signature.clone());
    if !curve.g1_is_in_subgroup(&signature) {
        return false;
    }
    // e(signature, generator) == e(point, public key), as one product.
    curve.pairing_check(
        vec![env, signature, -point],
        vec![
            env,
            Bls12381G2Affine::from_bytes(BytesN::from_array(env, &GENERATOR)),
            Bls12381G2Affine::from_bytes(BytesN::from_array(env, &PUBLIC_KEY)),
        ],
    )
}

/// Reads hexadecimal text while compiling, so the keys above stay readable.
const fn hex<const N: usize>(text: &[u8]) -> [u8; N] {
    assert!(text.len() == N * 2);
    let mut bytes = [0; N];
    let mut at = 0;
    while at < N {
        bytes[at] = digit(text[at * 2]) * 16 + digit(text[at * 2 + 1]);
        at += 1;
    }
    bytes
}

const fn digit(letter: u8) -> u8 {
    match letter {
        b'0'..=b'9' => letter - b'0',
        b'a'..=b'f' => letter - b'a' + 10,
        _ => panic!("not a hexadecimal digit"),
    }
}
