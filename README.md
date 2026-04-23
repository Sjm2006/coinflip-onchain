<div align="center">

# 🪙 CoinFlip On-Chain

### Decentralized coin flip · Stellar Soroban · No house edge · No backend

[![Stellar](https://img.shields.io/badge/Stellar-Testnet-7C3AED?style=for-the-badge&logo=stellar&logoColor=white)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/Soroban-Smart_Contract-0EA5E9?style=for-the-badge)](https://soroban.stellar.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Rust](https://img.shields.io/badge/Rust-Contract-CE422B?style=for-the-badge&logo=rust&logoColor=white)](https://www.rust-lang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](LICENSE)

<br/>

> **Pick a side. Sign the transaction. Let the chain decide.**  
> Every flip is settled on-chain — transparent, trustless, unstoppable.

</div>

---

## ✦ What is this?

**CoinFlip On-Chain** is a fully decentralized gambling dApp running on the **Stellar Soroban** smart contract platform. There is no server, no oracle, and no middleman — the outcome lives and dies on the blockchain.

- The **Soroban smart contract** (Rust) resolves every flip using a deterministic, tamper-resistant hash
- The **React frontend** speaks directly to the Soroban RPC — zero backend
- **Freighter Wallet** handles authentication and transaction signing in the browser

---

## ⚡ Features

| | Feature |
|---|---|
| 🔐 | **Wallet-native auth** — connect with Freighter, no passwords |
| 🎲 | **On-chain randomness** — SHA-256 of address + seed + ledger sequence |
| 📊 | **Per-player stats** — wins & losses stored in persistent Soroban storage |
| 🌍 | **Global counter** — total games played across all wallets |
| 🚫 | **No backend** — React talks directly to the Soroban RPC endpoint |
| 🔄 | **Replay protection** — ledger sequence prevents same-seed replays |

---

## 🛠 Tech Stack

```
┌─────────────────────────────────────────────────────────┐
│                      Frontend                           │
│         React 18  ·  Vite  ·  Tailwind CSS              │
├─────────────────────────────────────────────────────────┤
│                   Wallet Layer                          │
│    @stellar/freighter-api  ·  @stellar/stellar-sdk      │
├─────────────────────────────────────────────────────────┤
│                  Smart Contract                         │
│          Rust  ·  soroban-sdk 25.3.1  (WASM)           │
├─────────────────────────────────────────────────────────┤
│                     Network                             │
│         Stellar Testnet  ·  Soroban RPC                 │
└─────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
coinflip-onchain/
│
├── 📂 contract/                   # Soroban smart contract
│   ├── Cargo.toml
│   └── src/
│       └── lib.rs                 # play_coin_flip · get_user_stats · get_total_games
│
├── 📂 frontend/                   # React + Vite app
│   ├── index.html
│   └── src/
│       ├── App.jsx                # Root component
│       ├── config.js              # Contract ID & RPC config  ← update this
│       ├── main.jsx
│       ├── index.css
│       ├── components/
│       │   └── BetCard.jsx        # Stat display card
│       └── utils/
│           └── soroban.js         # All Soroban interactions
│
└── implementation.md              # Detailed setup reference
```

---

## 🚀 Quick Start

### Prerequisites

Make sure you have these installed before you begin:

- **Node.js 18+** → [nodejs.org](https://nodejs.org)
- **Rust toolchain** → [rustup.rs](https://rustup.rs)
- **Soroban CLI** → `cargo install --locked soroban-cli`
- **Freighter Wallet** → [freighter.app](https://freighter.app) *(set to Testnet)*

---

### 1 · Clone

```bash
git clone https://github.com/Sjm2006/coinflip-onchain.git
cd coinflip-onchain
```

### 2 · Install frontend dependencies

```bash
cd frontend
npm install
```

### 3 · Build the contract

```bash
cd ../contract
soroban build
```

Output → `contract/target/wasm32-unknown-unknown/release/gambling_contract.wasm`

### 4 · Deploy to Stellar Testnet

```bash
soroban deploy \
  --network testnet \
  --wasm target/wasm32-unknown-unknown/release/gambling_contract.wasm
```

> 📋 Copy the **Contract ID** from the output — you'll need it next.

### 5 · Configure the frontend

Open `frontend/src/config.js` and paste your contract ID:

```js
export const CONTRACT_ID        = 'YOUR_CONTRACT_ID_HERE';
export const SOROBAN_RPC_URL    = 'https://soroban-testnet.stellar.org';
export const NETWORK_PASSPHRASE = 'Test SDF Network ; September 2015';
```

### 6 · Run the app

```bash
cd ../frontend
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)** in your browser 🎉

---

## 🎮 How to Play

```
1.  Click  [ Connect Freighter ]  →  approve in your wallet
        ↓
2.  Type a seed string  (any text you like)
        ↓
3.  Choose  [ Heads ]  or  [ Tails ]
        ↓
4.  Click  [ Play Coin Flip ]  →  sign the transaction
        ↓
5.  Result resolves on-chain  →  your stats update instantly
```

---

## 🔐 How Randomness Works

The contract generates a pseudo-random value deterministically:

```
hash = SHA-256( player_address ‖ seed ‖ ledger_sequence )

result = hash % 2
  0  →  Heads
  1  →  Tails
```

| Component | Purpose |
|-----------|---------|
| `player_address` | Unique per wallet — no two players share entropy |
| `seed` | User-supplied string — adds custom entropy |
| `ledger_sequence` | Changes every ~5s — **prevents replay attacks** |

The player must **authorize the transaction via Freighter** before the contract executes — no signature, no flip.

---

## 📜 Contract API

```rust
// Play a round — returns true if the player wins
play_coin_flip(player: Address, seed: String, choice: bool) -> bool

// Returns (wins, losses) for a given wallet address
get_user_stats(player: Address) -> (i128, i128)

// Returns total games played across all players
get_total_games() -> i128
```

---

## 🧩 Contract Storage Layout

```
Persistent storage keys:
  ("wins",   player_address)  →  i128   per-player win count
  ("losses", player_address)  →  i128   per-player loss count
  "total"                     →  i128   global game counter
```

---

## 🤝 Contributing

Contributions are welcome!

```bash
# 1. Fork the repo
# 2. Create your feature branch
git checkout -b feature/my-feature

# 3. Commit your changes
git commit -m "feat: add my feature"

# 4. Push and open a Pull Request
git push origin feature/my-feature
```

Please open an issue first for major changes.

---

## 📄 License

Released under the **MIT License** — see [`LICENSE`](LICENSE) for details.

---

<div align="center">

Built on [Stellar](https://stellar.org) · Powered by [Soroban](https://soroban.stellar.org) · Signed by [Freighter](https://freighter.app)

</div>
