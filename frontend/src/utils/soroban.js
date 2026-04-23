import {
  requestAccess,
  getAddress,
  signTransaction,
  isConnected as freighterIsConnected,
} from "@stellar/freighter-api";
import {
  SorobanRpc,
  TransactionBuilder,
  Contract,
  Networks,
  xdr,
  nativeToScVal,
  Address,
  BASE_FEE,
} from "@stellar/stellar-sdk";
import { CONTRACT_ID, SOROBAN_RPC_URL, NETWORK_PASSPHRASE } from "../config";

// ✅ Use SorobanRpc.Server (not the old standalone Server)
const server = new SorobanRpc.Server(SOROBAN_RPC_URL, { allowHttp: false });

function isValidContractId(id) {
  return (
    typeof id === "string" &&
    id.length === 56 &&
    (id.startsWith("C") || id.startsWith("G"))
  );
}

// ✅ Contract only takes contractId — no server argument
const contract = isValidContractId(CONTRACT_ID)
  ? new Contract(CONTRACT_ID)
  : null;

// ─────────────────────────────────────────────
// Freighter connection
// ─────────────────────────────────────────────
export async function connectFreighter() {
  try {
    const availability = await freighterIsConnected();
    if (availability?.error) {
      console.error("Freighter availability check failed", availability.error);
    }

    if (
      !availability?.isConnected &&
      typeof window?.freighter === "undefined"
    ) {
      return {
        publicKey: "",
        error:
          "Freighter wallet is not installed or not available in this browser. Install Freighter and try again.",
      };
    }

    const access = await requestAccess();
    if (access?.error) {
      console.error("Freighter access error", access.error);
      return {
        publicKey: "",
        error: access.error.message || "Unable to connect to Freighter.",
      };
    }

    let publicKey = access?.address || "";
    if (!publicKey) {
      const current = await getAddress();
      if (current?.error) {
        console.error("Freighter getAddress error", current.error);
        return {
          publicKey: "",
          error:
            current.error.message || "Unable to read Freighter public key.",
        };
      }
      publicKey = current.address || "";
    }

    if (!publicKey) {
      return {
        publicKey: "",
        error: "Freighter did not return an account address.",
      };
    }

    return { publicKey };
  } catch (error) {
    console.error("Freighter connection failed", error);
    return {
      publicKey: "",
      error: error?.message || "Freighter connection failed.",
    };
  }
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function parseHorizonError(error) {
  const message = error?.message || "";
  if (message.includes("404")) {
    return "Testnet account not found. Fund the connected public key with Friendbot (https://friendbot.stellar.org) and retry.";
  }
  return message || "Soroban request failed. See the console for details.";
}

async function getSourceAccount(publicKey) {
  try {
    return await server.getAccount(publicKey);
  } catch (error) {
    const friendly = parseHorizonError(error);
    console.error("Failed to fetch account from Soroban RPC", error);
    throw new Error(friendly);
  }
}

/**
 * Sign and send a transaction, then poll until it is confirmed or failed.
 * Returns the full GetTransactionResponse.
 */
async function signAndSendTransaction(tx, publicKey) {
  // 1. Simulate first to get the proper resource footprint
  const simResult = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResult)) {
    throw new Error(
      `Simulation failed: ${simResult.error}`
    );
  }

  // 2. Assemble (adds soroban data / auth) then sign
  const assembled = SorobanRpc.assembleTransaction(tx, simResult).build();
  const envelopeXdr = assembled.toEnvelope().toXDR("base64");

  const signed = await signTransaction(envelopeXdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address: publicKey,
  });

  if (signed?.error) {
    throw new Error(
      signed.error.message || "Freighter rejected transaction signing."
    );
  }
  if (!signed?.signedTxXdr) {
    throw new Error("Failed to sign transaction with Freighter.");
  }

  // 3. Send
  const sendResponse = await server.sendTransaction(signed.signedTxXdr);
  if (sendResponse.status === "ERROR") {
    throw new Error(
      `Transaction submission error: ${JSON.stringify(sendResponse.errorResult)}`
    );
  }

  // 4. Poll for result
  const txHash = sendResponse.hash;
  let getResponse;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    getResponse = await server.getTransaction(txHash);
    if (getResponse.status !== SorobanRpc.Api.GetTransactionStatus.NOT_FOUND) {
      break;
    }
  }

  if (!getResponse || getResponse.status === SorobanRpc.Api.GetTransactionStatus.NOT_FOUND) {
    throw new Error("Transaction timed out waiting for confirmation.");
  }
  if (getResponse.status === SorobanRpc.Api.GetTransactionStatus.FAILED) {
    throw new Error(`Transaction failed on-chain. Result: ${getResponse.resultXdr}`);
  }

  return getResponse; // status === SUCCESS
}

// ─────────────────────────────────────────────
// Contract calls
// ─────────────────────────────────────────────

/**
 * Play the coin flip.
 * @param {string} publicKey - player's Stellar public key
 * @param {string} seed      - any non-empty string seed
 * @param {boolean} choice   - true = heads, false = tails
 */
export async function playCoinFlip(publicKey, seed, choice) {
  if (!contract) {
    throw new Error(
      "Contract ID is not configured. Update frontend/src/config.js with the deployed contract ID."
    );
  }

  const sourceAccount = await getSourceAccount(publicKey);

  // ✅ Correct ScVal encoding for each argument type
  const tx = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        "play_coin_flip",
        // player address as ScVal Address
        new Address(publicKey).toScVal(),
        // seed as ScVal string
        nativeToScVal(seed, { type: "string" }),
        // choice as ScVal bool
        nativeToScVal(choice, { type: "bool" })
      )
    )
    .setTimeout(30)
    .build();

  const result = await signAndSendTransaction(tx, publicKey);

  // Parse the boolean return value from the contract
  let win = false;
  try {
    const retVal = result.returnValue;
    if (retVal) {
      win = xdr.ScVal.fromXDR(retVal, "base64").value() === true;
    }
  } catch (e) {
    console.warn("Could not parse contract return value", e);
  }

  return { win, details: result };
}

/**
 * Read per-player stats (wins, losses) from the contract.
 */
export async function getUserStats(publicKey) {
  if (!contract) {
    throw new Error(
      "Contract ID is not configured. Update frontend/src/config.js with the deployed contract ID."
    );
  }

  const sourceAccount = await getSourceAccount(publicKey);

  const tx = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        "get_user_stats",
        // ✅ Correct: pass Address ScVal, not raw decoded bytes
        new Address(publicKey).toScVal()
      )
    )
    .setTimeout(30)
    .build();

  const simulated = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simulated)) {
    console.error("Simulation error for get_user_stats", simulated.error);
    return { wins: 0, losses: 0 };
  }

  // The contract returns (i128, i128) as a tuple / struct
  try {
    const retXdr = simulated.result?.retval;
    if (!retXdr) return { wins: 0, losses: 0 };
    const val = retXdr.value();
    const wins = Number(val?.[0]?.value?.() ?? 0);
    const losses = Number(val?.[1]?.value?.() ?? 0);
    return { wins, losses };
  } catch (e) {
    console.warn("Could not parse get_user_stats result", e);
    return { wins: 0, losses: 0 };
  }
}

/**
 * Read the global total games counter from the contract.
 */
export async function getTotalGames(publicKey) {
  if (!contract) {
    throw new Error(
      "Contract ID is not configured. Update frontend/src/config.js with the deployed contract ID."
    );
  }

  const sourceAccount = await getSourceAccount(publicKey);

  const tx = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call("get_total_games"))
    .setTimeout(30)
    .build();

  const simulated = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simulated)) {
    console.error("Simulation error for get_total_games", simulated.error);
    return 0;
  }

  try {
    const retXdr = simulated.result?.retval;
    if (!retXdr) return 0;
    return Number(retXdr.value() ?? 0);
  } catch (e) {
    console.warn("Could not parse get_total_games result", e);
    return 0;
  }
}
