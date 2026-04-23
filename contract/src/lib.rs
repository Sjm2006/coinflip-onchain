#![no_std]
use soroban_sdk::{contract, contractimpl, Address, Env, String, symbol_short, xdr::ToXdr};

#[contract]
pub struct GamblingContract;

#[contractimpl]
impl GamblingContract {
    /// Main play function: the user supplies a seed and picks heads or tails.
    /// The player address is explicitly passed so we record per-player stats.
    pub fn play_coin_flip(env: Env, player: Address, seed: String, choice: bool) -> bool {
        // Require the player to have authorized this call
        player.require_auth();

        let random_value = Self::calculate_random(&env, player.clone(), seed);
        let result_is_heads = random_value % 2 == 0;
        let win = result_is_heads == choice;

        Self::record_stats(&env, &player, win);
        Self::increment_total_games(&env);

        win
    }

    /// Read per-player win/loss statistics.
    pub fn get_user_stats(env: Env, player: Address) -> (i128, i128) {
        // ✅ Use a composite key per player so stats are isolated
        let wins_key = (symbol_short!("wins"), player.clone());
        let losses_key = (symbol_short!("losses"), player);

        let wins: i128 = env.storage().persistent().get(&wins_key).unwrap_or(0);
        let losses: i128 = env.storage().persistent().get(&losses_key).unwrap_or(0);
        (wins, losses)
    }

    /// Read the global total-games counter.
    pub fn get_total_games(env: Env) -> i128 {
        let total_key = symbol_short!("total");
        env.storage().persistent().get(&total_key).unwrap_or(0)
    }
}

impl GamblingContract {
    fn calculate_random(env: &Env, player: Address, seed: String) -> i128 {
        use soroban_sdk::Bytes;
        let mut data = Bytes::new(env);
        data.append(&player.to_xdr(env));
        data.append(&seed.to_xdr(env));
        // Mix in the ledger sequence for extra entropy (prevents replay with same seed)
        let ledger = env.ledger().sequence();
        data.append(&Bytes::from_array(env, &ledger.to_be_bytes()));
        let hash = env.crypto().sha256(&data);
        let bytes = hash.to_array();
        let value = (bytes[0] as i128)
            .wrapping_add((bytes[1] as i128) << 8)
            .wrapping_add((bytes[2] as i128) << 16)
            .wrapping_add((bytes[3] as i128) << 24);
        value.abs()
    }

    fn record_stats(env: &Env, player: &Address, win: bool) {
        // ✅ Per-player composite keys
        let key = if win {
            (symbol_short!("wins"), player.clone())
        } else {
            (symbol_short!("losses"), player.clone())
        };
        let current: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        env.storage().persistent().set(&key, &(current + 1));
    }

    fn increment_total_games(env: &Env) {
        let total_key = symbol_short!("total");
        let count: i128 = env.storage().persistent().get(&total_key).unwrap_or(0);
        env.storage().persistent().set(&total_key, &(count + 1));
    }
}
