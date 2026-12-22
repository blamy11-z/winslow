//! Shared setup. The clock's signatures in these tests are real ones, taken from
//! drand, and the tests live in September 2023, around round 1000.

mod money;
mod opening;
mod sealing;

use ed25519_dalek::{Signer as _, SigningKey};
use soroban_sdk::{
    testutils::{Address as _, EnvTestConfig, Ledger as _},
    token::StellarAssetClient,
    Address, Bytes, BytesN, Env,
};

use crate::{clock, contract::take_message, Letters, LettersClient, Readers, Sealing};

pub const DOLLAR: i128 = 10_000_000;
pub const ROUND: u64 = 1_000;
pub const OPENS: u64 = clock::GENESIS + (ROUND - 1) * clock::PERIOD;
pub const NOW: u64 = OPENS - 600;
pub const YEAR: u64 = 365 * 24 * 60 * 60;

pub struct World {
    pub env: Env,
    pub letters: LettersClient<'static>,
    pub usd: StellarAssetClient<'static>,
    pub writer: Address,
    /// The key inside the letter's link.
    pub link: SigningKey,
}

impl World {
    pub fn new() -> World {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        env.ledger().with_mut(|ledger| {
            ledger.timestamp = NOW;
            ledger.sequence_number = 1_000_000;
            ledger.min_persistent_entry_ttl = 120_960;
            ledger.max_entry_ttl = 3_110_400;
        });
        env.mock_all_auths();
        let usd = env.register_stellar_asset_contract_v2(Address::generate(&env));
        World {
            letters: LettersClient::new(&env, &env.register(Letters, (usd.address(),))),
            usd: StellarAssetClient::new(&env, &usd.address()),
            writer: Address::generate(&env),
            link: SigningKey::from_bytes(&[7; 32]),
            env,
        }
    }

    pub fn bytes(&self, fill: u8, size: usize) -> Bytes {
        Bytes::from_slice(&self.env, &std::vec![fill; size])
    }

    /// A private letter that opens in ten minutes.
    pub fn sealing(&self) -> Sealing {
        Sealing {
            round: ROUND,
            claim_key: BytesN::from_array(&self.env, &self.link.verifying_key().to_bytes()),
            readers: Readers::Link,
        }
    }

    pub fn seal(&self) -> u32 {
        self.letters
            .seal(&self.writer, &self.sealing(), &self.bytes(9, 100))
    }

    pub fn someone(&self) -> Address {
        let who = Address::generate(&self.env);
        self.usd.mint(&who, &(1_000 * DOLLAR));
        who
    }

    pub fn at(&self, time: u64) {
        self.env.ledger().set_timestamp(time);
    }

    pub fn proof(&self, key: &SigningKey, letter: u32, to: &Address) -> BytesN<64> {
        let message = self.env.as_contract(&self.letters.address, || {
            take_message(&self.env, letter, to)
        });
        let message: std::vec::Vec<u8> = message.iter().collect();
        BytesN::from_array(&self.env, &key.sign(&message).to_bytes())
    }

    pub fn held(&self) -> i128 {
        self.usd.balance(&self.letters.address)
    }
}
