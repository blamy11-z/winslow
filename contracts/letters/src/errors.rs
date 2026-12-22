//! Every way a call can be refused. The numbers are part of the public
//! interface and never change.

use soroban_sdk::contracterror;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// There is no letter with this id.
    NoSuchLetter = 1,

    // Sealing
    /// The day must be in the future, and within a hundred years.
    BadDay = 10,
    /// An encrypted letter is 1 to 120,000 bytes.
    BadSize = 11,
    /// The title of a public letter is 1 to 80 bytes.
    BadTitle = 12,

    // Opening
    /// The day has not come yet.
    TooEarly = 20,
    /// This is not the clock's signature for that round.
    BadSignature = 21,

    // Money
    /// The secret of a public letter is known to everyone, so money in it would
    /// go to whoever is fastest.
    PublicLetter = 29,
    /// The amount must be positive.
    BadAmount = 30,
    /// The money was already taken out.
    AlreadyTaken = 31,
    /// There is no money in this letter.
    NoMoney = 32,
    /// Unclaimed money returns to the writer only a year after the day.
    NotUnclaimed = 33,
    /// The token refused the transfer, for example for lack of funds.
    TransferRefused = 34,
    /// The token reported success but did not move exactly the amount asked.
    TransferMismatch = 35,
    /// A calculation left the range of its type.
    Overflow = 36,
}
