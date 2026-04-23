# Gambling Website Basic — Implementation Guide

## 1. Project Overview
This project is a minimal Stellar Soroban gambling website built for a hackathon. It includes a frontend in React + Tailwind and a Soroban smart contract in Rust. The dapp uses Freighter Wallet for account connection and transaction signing.

## 2. Prerequisites
- Node.js 18+ installed
- Rust toolchain installed
- Soroban CLI installed
- Freighter Wallet installed in the browser and set to testnet

## 3. Install dependencies
### Frontend
Open the terminal in `frontend/` and run:

```bash
cd frontend
npm install
```

### Contract
No extra Rust dependency install is needed beyond the Rust toolchain.

## 4. Setup Soroban CLI
Install Soroban CLI if you do not already have it:

```bash
cargo install --locked soroban-cli
```

Verify installation:

```bash
soroban --version
```

## 5. Build contract
From the workspace root:

```bash
cd contract
soroban build
```

This will produce a WASM contract artifact under `contract/target/wasm32-unknown-unknown/release/`.

## 6. Deploy contract
Deploy the contract to Stellar testnet with Soroban CLI:

```bash
cd contract
soroban deploy --network testnet --wasm target/wasm32-unknown-unknown/release/gambling_contract.wasm
```

After deploying, copy the contract ID from the CLI output.

## 7. Configure frontend contract ID
Open `frontend/src/config.js` and replace `REPLACE_WITH_YOUR_CONTRACT_ID` with the deployed contract ID.

Example:

```js
export const CONTRACT_ID = 'YOUR_DEPLOYED_CONTRACT_ID';
```

## 8. Run frontend locally
From `frontend/`:

```bash
npm run dev
```

Open the local Vite URL shown in the terminal, typically `http://localhost:5173`.

## 9. Connect wallet
1. Open the app in the browser.
2. Click `Connect Freighter`.
3. Approve the connection in Freighter.
4. Your public key should appear in the UI.

## 10. Play the game
1. Enter a seed string.
2. Pick heads or tails.
3. Click `Play Coin Flip`.
4. The contract will resolve the result and update your wins/losses.

## 11. Notes for developers
- The contract stores wins, losses, and total games on Soroban storage.
- No backend is used; the frontend interacts directly with the Soroban RPC endpoint.
- Keep the contract ID updated in `frontend/src/config.js`.
- For local development, use the Stellar testnet.

## 12. Recommended hackathon flow
1. Deploy contract.
2. Update frontend contract ID.
3. Run `npm run dev`.
4. Test wallet connect.
5. Use the coin flip flow to verify contract read/write.
