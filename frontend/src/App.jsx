import { useEffect, useState } from 'react';
import { connectFreighter, playCoinFlip, getUserStats, getTotalGames } from './utils/soroban';
import { CONTRACT_ID } from './config';

function App() {
  const [connected, setConnected] = useState(false);
  const [publicKey, setPublicKey] = useState('');
  const [message, setMessage] = useState('Connect your Freighter wallet to start.');
  const [stats, setStats] = useState({ wins: 0, losses: 0 });
  const [totalGames, setTotalGames] = useState(0);
  const [choice, setChoice] = useState(true);
  const [seed, setSeed] = useState('friendly-seed');
  const contractReady =
    CONTRACT_ID &&
    !CONTRACT_ID.includes('REPLACE_WITH_YOUR_CONTRACT_ID') &&
    CONTRACT_ID.length === 56 &&
    (CONTRACT_ID.startsWith('C') || CONTRACT_ID.startsWith('G'));

  useEffect(() => {
    if (connected && publicKey) {
      refreshStats();
    }
  }, [connected, publicKey]);

  async function handleConnect() {
    const result = await connectFreighter();
    if (result?.publicKey) {
      setConnected(true);
      setPublicKey(result.publicKey);
      setMessage('Wallet connected. Ready to play!');
    } else {
      setMessage(result?.error || 'Freighter not found or connection failed.');
    }
  }

  async function refreshStats() {
    try {
      const userStats = await getUserStats(publicKey);
      const total = await getTotalGames(publicKey);
      setStats(userStats);
      setTotalGames(total);
    } catch (error) {
      console.error(error);
      setMessage(error?.message || 'Unable to read contract data yet.');
    }
  }

  async function handlePlay() {
    if (!contractReady) {
      setMessage(
        `Contract ID is not configured or invalid. Check frontend/src/config.js and refresh the app.`
      );
      return;
    }
    if (!connected || !publicKey) {
      setMessage('Please connect Freighter first.');
      return;
    }
    setMessage('Submitting bet...');

    try {
      const result = await playCoinFlip(publicKey, seed, choice);
      if (result?.win === true) {
        setMessage('You won! 🎉 Refreshing your stats...');
      } else if (result?.win === false) {
        setMessage('You lost this round. Try again!');
      } else {
        setMessage('Transaction completed, but the contract result could not be parsed.');
      }
      await refreshStats();
    } catch (error) {
      console.error(error);
      setMessage(error?.message || 'Transaction failed or was rejected.');
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 px-4 py-10 text-slate-100">
      <div className="mx-auto max-w-4xl rounded-3xl border border-slate-700 bg-slate-900/90 p-8 shadow-2xl shadow-slate-950/40">
        <header className="mb-8 flex flex-col gap-4 rounded-2xl border border-slate-700 bg-slate-950/70 p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-semibold text-emerald-300">Gambling Website Basic</h1>
              <p className="mt-2 max-w-2xl text-slate-300">
                Simple Soroban-powered coin flip game. Connect Freighter, place a bet, and track wins/losses.
              </p>
            </div>
            <button
              onClick={handleConnect}
              className="rounded-full bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              {connected ? 'Wallet connected' : 'Connect Freighter'}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-900/90 p-4 text-slate-200">
              <p className="text-sm uppercase text-slate-500">Public Key</p>
              <p className="break-all text-sm font-medium">{publicKey || 'Not connected'}</p>
            </div>
            <div className="rounded-2xl bg-slate-900/90 p-4 text-slate-200">
              <p className="text-sm uppercase text-slate-500">Contract ID</p>
              <p className="break-all text-sm font-medium">{CONTRACT_ID}</p>
            </div>
          </div>
        </header>

        <main className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="space-y-6 rounded-3xl border border-slate-700 bg-slate-950/80 p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-emerald-300">Coin Flip Bet</h2>
                <p className="text-slate-400">Pick heads or tails and submit a seed to play.</p>
              </div>
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs uppercase tracking-[0.2em] text-slate-400">
                Testnet only
              </span>
            </div>

            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <label className="block rounded-2xl border border-slate-700 bg-slate-900 p-4">
                  <span className="text-sm text-slate-400">Seed</span>
                  <input
                    value={seed}
                    onChange={(e) => setSeed(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none focus:border-emerald-400"
                    placeholder="Enter a secret seed"
                  />
                </label>
                <label className="block rounded-2xl border border-slate-700 bg-slate-900 p-4">
                  <span className="text-sm text-slate-400">Choice</span>
                  <select
                    value={choice ? 'heads' : 'tails'}
                    onChange={(e) => setChoice(e.target.value === 'heads')}
                    className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none focus:border-emerald-400"
                  >
                    <option value="heads">Heads</option>
                    <option value="tails">Tails</option>
                  </select>
                </label>
              </div>

              <button
                onClick={handlePlay}
                className="w-full rounded-3xl bg-emerald-500 px-6 py-4 text-lg font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Play Coin Flip
              </button>

              <p className="rounded-2xl bg-slate-900/90 p-4 text-slate-300">{message}</p>
            </div>
          </section>

          <aside className="space-y-5 rounded-3xl border border-slate-700 bg-slate-950/80 p-6">
            <div className="rounded-3xl bg-slate-900/80 p-5">
              <h3 className="text-xl font-semibold text-emerald-300">Game Stats</h3>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-2xl bg-slate-800 p-4">
                  <span className="text-slate-400">Total games</span>
                  <span className="text-lg font-semibold text-slate-100">{totalGames}</span>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-slate-800 p-4">
                  <span className="text-slate-400">Wins</span>
                  <span className="text-lg font-semibold text-emerald-300">{stats.wins}</span>
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-slate-800 p-4">
                  <span className="text-slate-400">Losses</span>
                  <span className="text-lg font-semibold text-rose-300">{stats.losses}</span>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-slate-900/80 p-5 text-slate-300">
              <h3 className="text-xl font-semibold text-emerald-300">Developer Notes</h3>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-400">
                <li>Uses Soroban contract storage for game data.</li>
                <li>Freighter signs transactions from the browser.</li>
                <li>No backend required — frontend talks directly to testnet.</li>
              </ul>
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}

export default App;
