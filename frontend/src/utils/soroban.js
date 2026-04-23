import {
  requestAccess,
  getAddress,
  signTransaction,
  isConnected as freighterIsConnected,
} from "@stellar/freighter-api";
import * as StellarSdk from "@stellar/stellar-sdk";
import {
  TransactionBuilder,
  Contract,
  xdr,
  nativeToScVal,
  Address,
  BASE_FEE,
} from "@stellar/stellar-sdk";
import { CONTRACT_ID, SOROBAN_RPC_URL, NETWORK_PASSPHRASE } from "../config";

const SorobanRpc =
  StellarSdk.SorobanRpc ??
  StellarSdk.rpc ??
  StellarSdk.default?.SorobanRpc;

const ServerClass = SorobanRpc?.Server ?? SorobanRpc?.RpcServer;
const server = new ServerClass(SOROBAN_RPC_URL, { allowHttp: false });

function isValidContractId(id) {
  return (
    typeof id === "string" &&
    id.length === 56 &&
    (id.startsWith("C") || id.startsWith("G"))
  );
}

const contract = isValidContractId(CONTRACT_ID)
  ? new Contract(CONTRACT_ID)
  : null;

// ─────────────────────────────────────────────
// Freighter connection
// ─────────────────────────────────────────────
export async function connectFreighter() {
  try {
    const availability = await freighterIsConnected();

    if (
      !availability?.isConnected &&
      typeof window?.freighter === "undefined"
    ) {
      return {
        publicKey: "",
        error: "Freighter wallet is not installed. Install it from freighter.app and try again.",
      };
    }

    const access = await requestAccess();
    if (access?.error) {
      return {
        publicKey: "",
        error: access.error.message || "Unable to connect to Freighter.",
      };
    }

    let publicKey = access?.address || "";
    if (!publicKey) {
      const current = await getAddress();
      if (current?.error) {
        return {
          publicKey: "",
          error: current.error.message || "Unable to read Freighter public key.",
        };
      }
      publicKey = current.address || "";
    }

    if (!publicKey) {
      return { publicKey: "", error: "Freighter did not return an account address." };
    }

    return { publicKey };
  } catch (error) {
    return { publicKey: "", error: error?.message || "Freighter connection failed." };
  }
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function parseHorizonError(error) {
  const message = error?.message || "";
  if (message.includes("404")) {
    return "Testnet account not found. Fund your key at https://friendbot.stellar.org and retry.";
  }
  return message || "Soroban request failed. See the console for details.";
}

async function getSourceAccount(publicKey) {
  try {
    return await server.getAccount(publicKey);
  } catch (error) {
    throw new Error(parseHorizonError(error));
  }
}

async function signAndSendTransaction(tx, publicKey) {
  // 1. Simulate
  const simResult = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(simResult)) {
    throw new Error(`Simulation failed: ${simResult.error}`);
  }

  // 2. Assemble
  const assembleResult = SorobanRpc.assembleTransaction(tx, simResult);

  // ── DEBUG: log exactly what assembleTransaction returned ──
  console.log("assembleResult type:", typeof assembleResult);
  console.log("assembleResult constructor:", assembleResult?.constructor?.name);
  console.log("has .build:", typeof assembleResult?.build);
  console.log("has .toXDR:", typeof assembleResult?.toXDR);
  console.log("has .toEnvelope:", typeof assembleResult?.toEnvelope);
  console.log("keys:", Object.getOwnPropertyNames(Object.getPrototypeOf(assembleResult)));

  // 3. Get the final Transaction object — try every known path
  let finalTx = assembleResult;

  // Path A: it's a TransactionBuilder — call .build()
  if (typeof finalTx.build === "function") {
    console.log("Taking path A: calling .build()");
    finalTx = finalTx.build();
    console.log("After .build() — constructor:", finalTx?.constructor?.name);
    console.log("After .build() — has .toXDR:", typeof finalTx?.toXDR);
    console.log("After .build() — has .toEnvelope:", typeof finalTx?.toEnvelope);
  }

  // 4. Get XDR envelope string
  let envelopeXdr;

  if (typeof finalTx.toEnvelope === "function") {
    console.log("Getting XDR via toEnvelope()");
    envelopeXdr = finalTx.toEnvelope().toXDR("base64");
  } else if (typeof finalTx.toXDR === "function") {
    console.log("Getting XDR via toXDR()");
    envelopeXdr = finalTx.toXDR("base64");
  } else {
    // Last resort: use stellar-base TransactionBuilder.fromXDR round-trip
    console.error("NEITHER toEnvelope NOR toXDR found on finalTx!");
    console.error("finalTx keys:", Object.getOwnPropertyNames(Object.getPrototypeOf(finalTx)));
    throw new Error(
      "Cannot get XDR from assembled transaction. " +
      "Constructor: " + finalTx?.constructor?.name + ". " +
      "Proto methods: " + Object.getOwnPropertyNames(Object.getPrototypeOf(finalTx)).join(", ")
    );
  }

  // 5. Sign with Freighter
  const signed = await signTransaction(envelopeXdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address: publicKey,
  });

  if (signed?.error) {
    throw new Error(signed.error.message || "Freighter rejected transaction signing.");
  }

  const signedXdr = signed?.signedTxXdr ?? signed;
  if (!signedXdr || typeof signedXdr !== "string") {
    throw new Error("Failed to get signed XDR from Freighter.");
  }

  // 6. Send
  const sendResponse = await server.sendTransaction(signedXdr);
  if (sendResponse.status === "ERROR") {
    throw new Error(`Transaction submission error: ${JSON.stringify(sendResponse.errorResult)}`);
  }

  // 7. Poll for confirmation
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

  return getResponse;
}

// ─────────────────────────────────────────────
// Contract calls
// ─────────────────────────────────────────────
export async function playCoinFlip(publicKey, seed, choice) {
  if (!contract) {
    throw new Error("Contract ID is not configured. Update src/config.js.");
  }

  const sourceAccount = await getSourceAccount(publicKey);

  const tx = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        "play_coin_flip",
        nativeToScVal(seed, { type: "string" }),
        nativeToScVal(choice, { type: "bool" })
      )
    )
    .setTimeout(30)
    .build();

  const result = await signAndSendTransaction(tx, publicKey);

  let win = false;
  try {
    const retVal = result.returnValue;
    if (retVal) {
      if (typeof retVal === "string") {
        win = xdr.ScVal.fromXDR(retVal, "base64").value() === true;
      } else if (typeof retVal.value === "function") {
        win = retVal.value() === true;
      }
    }
  } catch (e) {
    console.warn("Could not parse contract return value", e);
  }

  return { win, details: result };
}

export async function getUserStats(publicKey) {
  if (!contract) return { wins: 0, losses: 0 };
  try {
    const sourceAccount = await getSourceAccount(publicKey);
    const tx = new TransactionBuilder(sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call("get_user_stats", new Address(publicKey).toScVal()))
      .setTimeout(30)
      .build();

    const simulated = await server.simulateTransaction(tx);
    if (SorobanRpc.Api.isSimulationError(simulated)) return { wins: 0, losses: 0 };

    const retXdr = simulated.result?.retval;
    if (!retXdr) return { wins: 0, losses: 0 };
    const val = retXdr.value();
    return {
      wins: Number(val?.[0]?.value?.() ?? 0),
      losses: Number(val?.[1]?.value?.() ?? 0),
    };
  } catch (e) {
    console.warn("getUserStats failed", e);
    return { wins: 0, losses: 0 };
  }
}

export async function getTotalGames(publicKey) {
  if (!contract) return 0;
  try {
    const sourceAccount = await getSourceAccount(publicKey);
    const tx = new TransactionBuilder(sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call("get_total_games"))
      .setTimeout(30)
      .build();

    const simulated = await server.simulateTransaction(tx);
    if (SorobanRpc.Api.isSimulationError(simulated)) return 0;

    const retXdr = simulated.result?.retval;
    if (!retXdr) return 0;
    return Number(retXdr.value() ?? 0);
  } catch (e) {
    console.warn("getTotalGames failed", e);
    return 0;
  }
}