//! One event per change, so that a letter can be followed from outside. The
//! first topic is the event name in snake case, the second the letter's id.

use soroban_sdk::{contractevent, Address};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sealed {
    #[topic]
    pub letter: u32,
    #[topic]
    pub from: Address,
    pub opens_at: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Gave {
    #[topic]
    pub letter: u32,
    #[topic]
    pub from: Address,
    pub amount: i128,
}

/// The clock's signature for a round was stored. Every letter that waited for
/// this round can be read from now on.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Struck {
    #[topic]
    pub round: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Took {
    #[topic]
    pub letter: u32,
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Returned {
    #[topic]
    pub letter: u32,
    #[topic]
    pub to: Address,
    pub amount: i128,
}
