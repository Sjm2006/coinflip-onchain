import { useEffect, useState, useRef } from 'react';
import { connectFreighter, playCoinFlip, getUserStats, getTotalGames } from './utils/soroban';
import { CONTRACT_ID } from './config';

/* ─── tiny helpers ─── */
const shortKey = (k) => (k ? `${k.slice(0, 6)}…${k.slice(-4)}` : '');
const winRate = (w, l) => {
  const total = w + l;
  return total === 0 ? 0 : Math.round((w / total) * 100);
};

/* ─── Coin component ─── */
function Coin({ flipping, result }) {
  return (
    <div className={`coin-wrapper${flipping ? ' flipping' : ''}`}>
      <div className="coin">
        <div className="coin-face coin-heads">
          <span>★</span>
        </div>
        <div className="coin-face coin-tails">
          <span>✦</span>
        </div>
      </div>
      {result !== null && !flipping && (
        <div className={`result-badge ${result ? 'win' : 'lose'}`}>
          {result ? 'WIN' : 'LOSE'}
        </div>
      )}
    </div>
  );
}

/* ─── History item ─── */
function HistoryItem({ item, index }) {
  return (
    <div
      className="history-item"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <span className={`hi-badge ${item.win ? 'win' : 'lose'}`}>
        {item.win ? '↑' : '↓'}
      </span>
      <span className="hi-choice">{item.choice ? 'Heads' : 'Tails'}</span>
      <span className="hi-seed" title={item.seed}>{item.seed.slice(0, 14)}{item.seed.length > 14 ? '…' : ''}</span>
      <span className={`hi-result ${item.win ? 'win' : 'lose'}`}>
        {item.win ? '+1' : '−1'}
      </span>
    </div>
  );
}

export default function App() {
  const [connected, setConnected] = useState(false);
  const [publicKey, setPublicKey] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info'); // info | success | error
  const [stats, setStats] = useState({ wins: 0, losses: 0 });
  const [totalGames, setTotalGames] = useState(0);
  const [choice, setChoice] = useState(true);
  const [seed, setSeed] = useState('lucky-seed');
  const [flipping, setFlipping] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [particles, setParticles] = useState([]);
  const confettiRef = useRef(null);

  const contractReady =
    CONTRACT_ID &&
    !CONTRACT_ID.includes('REPLACE_WITH_YOUR_CONTRACT_ID') &&
    CONTRACT_ID.length === 56 &&
    (CONTRACT_ID.startsWith('C') || CONTRACT_ID.startsWith('G'));

  useEffect(() => {
    if (connected && publicKey) refreshStats();
  }, [connected, publicKey]);

  function showMessage(msg, type = 'info') {
    setMessage(msg);
    setMessageType(type);
  }

  async function handleConnect() {
    setLoading(true);
    const result = await connectFreighter();
    setLoading(false);
    if (result?.publicKey) {
      setConnected(true);
      setPublicKey(result.publicKey);
      showMessage('Wallet connected — ready to flip!', 'success');
    } else {
      showMessage(result?.error || 'Freighter not found or connection failed.', 'error');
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
    }
  }

  function spawnConfetti() {
    const arr = Array.from({ length: 24 }, (_, i) => ({
      id: Date.now() + i,
      x: Math.random() * 100,
      color: ['#34d399', '#fbbf24', '#60a5fa', '#f472b6', '#a78bfa'][Math.floor(Math.random() * 5)],
      delay: Math.random() * 0.4,
      size: 6 + Math.random() * 8,
    }));
    setParticles(arr);
    setTimeout(() => setParticles([]), 2200);
  }

  async function handlePlay() {
    if (!contractReady) {
      showMessage('Contract ID not configured. Check config.js.', 'error');
      return;
    }
    if (!connected || !publicKey) {
      showMessage('Connect your Freighter wallet first.', 'error');
      return;
    }
    if (!seed.trim()) {
      showMessage('Enter a seed before flipping.', 'error');
      return;
    }

    setFlipping(true);
    setLastResult(null);
    showMessage('Flipping the coin…', 'info');

    try {
      const result = await playCoinFlip(publicKey, seed, choice);
      setFlipping(false);
      setLastResult(result?.win ?? null);

      if (result?.win === true) {
        showMessage('You won! 🎉', 'success');
        spawnConfetti();
      } else if (result?.win === false) {
        showMessage('So close — try again!', 'error');
      } else {
        showMessage('Transaction completed — result unclear.', 'info');
      }

      if (result?.win !== undefined) {
        setHistory((h) => [{ win: result.win, choice, seed, ts: Date.now() }, ...h].slice(0, 10));
      }

      await refreshStats();
    } catch (error) {
      setFlipping(false);
      console.error(error);
      showMessage(error?.message || 'Transaction failed or rejected.', 'error');
    }
  }

  const rate = winRate(stats.wins, stats.losses);

  return (
    <>
      {/* Google Font */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=Space+Mono:ital,wght@0,400;0,700;1,400&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg: #07090f;
          --surface: #0d1117;
          --surface2: #161c27;
          --border: #1f2937;
          --border-glow: #22c55e44;
          --green: #22c55e;
          --green-bright: #4ade80;
          --green-dim: #166534;
          --red: #f43f5e;
          --yellow: #fbbf24;
          --text: #e2e8f0;
          --text-muted: #64748b;
          --text-dim: #94a3b8;
          --radius: 16px;
          --font-display: 'Syne', sans-serif;
          --font-mono: 'Space Mono', monospace;
        }

        body {
          background: var(--bg);
          color: var(--text);
          font-family: var(--font-display);
          min-height: 100vh;
          overflow-x: hidden;
        }

        /* Animated grid background */
        .grid-bg {
          position: fixed;
          inset: 0;
          background-image:
            linear-gradient(rgba(34,197,94,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(34,197,94,0.03) 1px, transparent 1px);
          background-size: 48px 48px;
          pointer-events: none;
          z-index: 0;
        }

        .glow-orb {
          position: fixed;
          width: 600px;
          height: 600px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(34,197,94,0.07) 0%, transparent 70%);
          top: -200px;
          right: -200px;
          pointer-events: none;
          z-index: 0;
          animation: orbFloat 8s ease-in-out infinite;
        }

        @keyframes orbFloat {
          0%, 100% { transform: translate(0,0); }
          50% { transform: translate(-30px, 40px); }
        }

        /* Layout */
        .app {
          position: relative;
          z-index: 1;
          max-width: 1100px;
          margin: 0 auto;
          padding: 32px 20px 60px;
        }

        /* Header */
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 40px;
          padding-bottom: 28px;
          border-bottom: 1px solid var(--border);
        }

        .logo-group { display: flex; flex-direction: column; gap: 4px; }

        .logo-tag {
          font-size: 10px;
          font-family: var(--font-mono);
          letter-spacing: 0.2em;
          color: var(--green);
          text-transform: uppercase;
          background: rgba(34,197,94,0.08);
          border: 1px solid rgba(34,197,94,0.2);
          border-radius: 4px;
          padding: 2px 8px;
          display: inline-block;
          width: fit-content;
        }

        .logo-title {
          font-size: clamp(24px, 4vw, 38px);
          font-weight: 800;
          letter-spacing: -0.03em;
          line-height: 1;
          color: var(--text);
        }

        .logo-title span { color: var(--green); }

        .connect-btn {
          display: flex;
          align-items: center;
          gap: 10px;
          background: var(--surface2);
          border: 1px solid var(--border);
          color: var(--text-dim);
          font-family: var(--font-display);
          font-size: 14px;
          font-weight: 600;
          padding: 11px 20px;
          border-radius: 12px;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .connect-btn:hover { border-color: var(--green); color: var(--green); }
        .connect-btn.active {
          background: rgba(34,197,94,0.08);
          border-color: var(--green);
          color: var(--green);
        }
        .connect-btn .dot {
          width: 8px; height: 8px;
          border-radius: 50%;
          background: var(--text-muted);
          flex-shrink: 0;
        }
        .connect-btn.active .dot {
          background: var(--green);
          box-shadow: 0 0 6px var(--green);
          animation: pulse-dot 1.5s ease-in-out infinite;
        }

        @keyframes pulse-dot {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }

        /* Address bar */
        .address-bar {
          display: flex;
          gap: 12px;
          margin-bottom: 32px;
          flex-wrap: wrap;
        }
        .addr-chip {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 8px 14px;
          font-family: var(--font-mono);
          font-size: 12px;
          color: var(--text-muted);
          display: flex;
          gap: 8px;
          align-items: center;
        }
        .addr-chip span:first-child { color: var(--text-dim); font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; }

        /* Grid layout */
        .grid {
          display: grid;
          grid-template-columns: 1fr 340px;
          gap: 20px;
          align-items: start;
        }
        @media (max-width: 820px) {
          .grid { grid-template-columns: 1fr; }
          .header { flex-direction: column; align-items: flex-start; gap: 16px; }
        }

        /* Card */
        .card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 28px;
          position: relative;
          overflow: hidden;
        }
        .card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(34,197,94,0.3), transparent);
        }

        .card-title {
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--text-muted);
          margin-bottom: 20px;
        }

        /* Coin */
        .coin-area {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          padding: 32px 0;
          position: relative;
        }

        .coin-wrapper {
          position: relative;
          width: 130px;
          height: 130px;
          perspective: 800px;
        }

        .coin {
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          transition: transform 0.4s;
          border-radius: 50%;
          position: relative;
        }

        .coin-wrapper.flipping .coin {
          animation: coinSpin 0.8s linear infinite;
        }

        @keyframes coinSpin {
          0% { transform: rotateY(0deg); }
          100% { transform: rotateY(360deg); }
        }

        .coin-face {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 42px;
          backface-visibility: hidden;
          border: 3px solid;
        }

        .coin-heads {
          background: radial-gradient(circle at 35% 35%, #fde68a, #d97706);
          border-color: #92400e;
          color: #78350f;
          box-shadow: inset 0 -6px 12px rgba(0,0,0,0.2), 0 0 24px rgba(251,191,36,0.2);
        }

        .coin-tails {
          background: radial-gradient(circle at 35% 35%, #c0c0c0, #6b7280);
          border-color: #374151;
          color: #1f2937;
          box-shadow: inset 0 -6px 12px rgba(0,0,0,0.2), 0 0 24px rgba(156,163,175,0.2);
          transform: rotateY(180deg);
        }

        .result-badge {
          position: absolute;
          bottom: -12px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.15em;
          padding: 4px 12px;
          border-radius: 20px;
          font-family: var(--font-mono);
          animation: badgePop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .result-badge.win { background: rgba(34,197,94,0.2); color: var(--green); border: 1px solid var(--green); }
        .result-badge.lose { background: rgba(244,63,94,0.2); color: var(--red); border: 1px solid var(--red); }
        @keyframes badgePop {
          from { transform: translateX(-50%) scale(0.4); opacity: 0; }
          to { transform: translateX(-50%) scale(1); opacity: 1; }
        }

        /* Controls */
        .controls { display: flex; flex-direction: column; gap: 16px; margin-top: 8px; }

        .input-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

        .field { display: flex; flex-direction: column; gap: 6px; }
        .field label { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); }

        .field input,
        .field select {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 10px;
          color: var(--text);
          font-family: var(--font-mono);
          font-size: 13px;
          padding: 11px 14px;
          outline: none;
          transition: border-color 0.2s;
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
        }
        .field input:focus,
        .field select:focus { border-color: var(--green); box-shadow: 0 0 0 3px rgba(34,197,94,0.1); }

        /* Choice toggles */
        .choice-toggle { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .toggle-opt {
          padding: 12px;
          border-radius: 10px;
          border: 1px solid var(--border);
          background: var(--surface2);
          cursor: pointer;
          text-align: center;
          font-size: 13px;
          font-weight: 700;
          color: var(--text-muted);
          transition: all 0.2s;
          user-select: none;
        }
        .toggle-opt:hover { border-color: var(--text-muted); color: var(--text); }
        .toggle-opt.selected {
          border-color: var(--green);
          background: rgba(34,197,94,0.08);
          color: var(--green);
        }
        .toggle-opt .tog-icon { font-size: 20px; display: block; margin-bottom: 4px; }

        /* Play button */
        .play-btn {
          width: 100%;
          padding: 16px;
          border-radius: 14px;
          border: none;
          background: linear-gradient(135deg, #16a34a, #22c55e);
          color: #052e16;
          font-family: var(--font-display);
          font-size: 16px;
          font-weight: 800;
          letter-spacing: 0.02em;
          cursor: pointer;
          transition: all 0.2s;
          position: relative;
          overflow: hidden;
          box-shadow: 0 4px 20px rgba(34,197,94,0.25);
        }
        .play-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 32px rgba(34,197,94,0.35);
        }
        .play-btn:active:not(:disabled) { transform: translateY(0); }
        .play-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          transform: none;
        }

        /* Message */
        .msg-box {
          border-radius: 12px;
          padding: 12px 16px;
          font-family: var(--font-mono);
          font-size: 12px;
          line-height: 1.5;
          border: 1px solid;
          transition: all 0.3s;
        }
        .msg-box.info { background: rgba(99,102,241,0.08); border-color: rgba(99,102,241,0.3); color: #a5b4fc; }
        .msg-box.success { background: rgba(34,197,94,0.08); border-color: rgba(34,197,94,0.3); color: var(--green); }
        .msg-box.error { background: rgba(244,63,94,0.08); border-color: rgba(244,63,94,0.3); color: var(--red); }

        /* Stat cards */
        .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }

        .stat-card {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 16px;
          text-align: center;
        }
        .stat-card .sv {
          font-size: 28px;
          font-weight: 800;
          line-height: 1;
          font-family: var(--font-mono);
        }
        .stat-card .sl {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: var(--text-muted);
          margin-top: 4px;
        }
        .sv.green { color: var(--green); }
        .sv.red { color: var(--red); }
        .sv.yellow { color: var(--yellow); }
        .sv.white { color: var(--text); }

        .total-stat {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 14px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
        }
        .total-stat .tl { font-size: 12px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; }
        .total-stat .tv { font-family: var(--font-mono); font-size: 20px; font-weight: 700; color: var(--text); }

        /* Win rate bar */
        .rate-bar-wrap { margin-bottom: 20px; }
        .rate-bar-header { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 11px; }
        .rate-bar-header span:first-child { color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em; }
        .rate-bar-header span:last-child { font-family: var(--font-mono); font-weight: 700; color: var(--green); }
        .rate-bar-track { height: 6px; background: var(--surface2); border-radius: 99px; overflow: hidden; border: 1px solid var(--border); }
        .rate-bar-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--green-dim), var(--green)); transition: width 0.8s cubic-bezier(0.4,0,0.2,1); }

        /* History */
        .history-list { display: flex; flex-direction: column; gap: 6px; }
        .history-item {
          display: flex;
          align-items: center;
          gap: 10px;
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 9px 12px;
          font-size: 12px;
          animation: slideIn 0.3s ease forwards;
          opacity: 0;
        }
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .hi-badge {
          width: 20px; height: 20px;
          border-radius: 6px;
          display: flex; align-items: center; justify-content: center;
          font-weight: 800; font-size: 11px; flex-shrink: 0;
        }
        .hi-badge.win { background: rgba(34,197,94,0.15); color: var(--green); }
        .hi-badge.lose { background: rgba(244,63,94,0.15); color: var(--red); }
        .hi-choice { color: var(--text-dim); flex-shrink: 0; }
        .hi-seed { color: var(--text-muted); font-family: var(--font-mono); flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .hi-result { font-family: var(--font-mono); font-weight: 700; flex-shrink: 0; }
        .hi-result.win { color: var(--green); }
        .hi-result.lose { color: var(--red); }

        .empty-history {
          text-align: center;
          padding: 24px;
          color: var(--text-muted);
          font-size: 13px;
          font-family: var(--font-mono);
          border: 1px dashed var(--border);
          border-radius: 12px;
        }

        /* Confetti */
        .confetti-particle {
          position: fixed;
          width: var(--size);
          height: var(--size);
          top: 40%;
          left: var(--x);
          border-radius: 2px;
          background: var(--color);
          pointer-events: none;
          z-index: 999;
          animation: confettiFall 2s ease-in forwards;
          animation-delay: var(--delay);
          opacity: 0;
        }
        @keyframes confettiFall {
          0% { opacity: 1; transform: translateY(0) rotate(0deg); }
          100% { opacity: 0; transform: translateY(300px) rotate(720deg); }
        }

        /* Network badge */
        .network-badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 10px;
          font-family: var(--font-mono);
          letter-spacing: 0.1em;
          padding: 4px 10px;
          border-radius: 6px;
          background: rgba(251,191,36,0.08);
          border: 1px solid rgba(251,191,36,0.2);
          color: var(--yellow);
          text-transform: uppercase;
        }
        .network-badge::before {
          content: '';
          width: 5px; height: 5px;
          border-radius: 50%;
          background: var(--yellow);
          flex-shrink: 0;
        }

        .section-divider {
          border: none;
          border-top: 1px solid var(--border);
          margin: 20px 0;
        }
      `}</style>

      <div className="grid-bg" />
      <div className="glow-orb" />

      {/* Confetti */}
      {particles.map((p) => (
        <div
          key={p.id}
          className="confetti-particle"
          style={{
            '--x': `${p.x}%`,
            '--color': p.color,
            '--delay': `${p.delay}s`,
            '--size': `${p.size}px`,
          }}
        />
      ))}

      <div className="app">
        {/* Header */}
        <header className="header">
          <div className="logo-group">
            <span className="logo-tag">Soroban · Testnet</span>
            <h1 className="logo-title">Coin<span>Flip</span></h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className="network-badge">Testnet</span>
            <button
              onClick={handleConnect}
              className={`connect-btn ${connected ? 'active' : ''}`}
              disabled={loading}
            >
              <span className="dot" />
              {loading ? 'Connecting…' : connected ? `${shortKey(publicKey)}` : 'Connect Wallet'}
            </button>
          </div>
        </header>

        {/* Address chips */}
        {(publicKey || CONTRACT_ID) && (
          <div className="address-bar">
            {publicKey && (
              <div className="addr-chip">
                <span>Wallet</span>
                <span style={{ color: '#e2e8f0' }}>{shortKey(publicKey)}</span>
              </div>
            )}
            {CONTRACT_ID && (
              <div className="addr-chip">
                <span>Contract</span>
                <span style={{ color: '#e2e8f0' }}>{shortKey(CONTRACT_ID)}</span>
              </div>
            )}
          </div>
        )}

        {/* Main grid */}
        <div className="grid">
          {/* Left: play panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Coin card */}
            <div className="card">
              <div className="coin-area">
                <Coin flipping={flipping} result={lastResult} />
              </div>

              <hr className="section-divider" />

              <div className="controls">
                {/* Choice toggle */}
                <div className="field">
                  <label>Your Pick</label>
                  <div className="choice-toggle">
                    <div
                      className={`toggle-opt ${choice ? 'selected' : ''}`}
                      onClick={() => setChoice(true)}
                    >
                      <span className="tog-icon">🪙</span>
                      Heads
                    </div>
                    <div
                      className={`toggle-opt ${!choice ? 'selected' : ''}`}
                      onClick={() => setChoice(false)}
                    >
                      <span className="tog-icon">🌑</span>
                      Tails
                    </div>
                  </div>
                </div>

                {/* Seed */}
                <div className="field">
                  <label>Secret Seed</label>
                  <input
                    value={seed}
                    onChange={(e) => setSeed(e.target.value)}
                    placeholder="Enter your seed"
                    disabled={flipping}
                  />
                </div>

                <button
                  className="play-btn"
                  onClick={handlePlay}
                  disabled={flipping || !connected}
                >
                  {flipping ? 'Flipping…' : !connected ? 'Connect Wallet to Play' : '⚡ Flip the Coin'}
                </button>

                {message && (
                  <div className={`msg-box ${messageType}`}>
                    {message}
                  </div>
                )}
              </div>
            </div>

            {/* History */}
            <div className="card">
              <p className="card-title">Recent Flips</p>
              {history.length === 0 ? (
                <div className="empty-history">No flips yet — play to see history</div>
              ) : (
                <div className="history-list">
                  {history.map((item, i) => (
                    <HistoryItem key={item.ts} item={item} index={i} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: stats panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <p className="card-title">Your Stats</p>

              <div className="total-stat">
                <span className="tl">Total Games</span>
                <span className="tv">{totalGames}</span>
              </div>

              <div className="stat-grid">
                <div className="stat-card">
                  <div className={`sv green`}>{stats.wins}</div>
                  <div className="sl">Wins</div>
                </div>
                <div className="stat-card">
                  <div className={`sv red`}>{stats.losses}</div>
                  <div className="sl">Losses</div>
                </div>
              </div>

              <div className="rate-bar-wrap">
                <div className="rate-bar-header">
                  <span>Win Rate</span>
                  <span>{rate}%</span>
                </div>
                <div className="rate-bar-track">
                  <div className="rate-bar-fill" style={{ width: `${rate}%` }} />
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="card">
              <p className="card-title">How it works</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  ['1', 'Connect your Freighter wallet (Testnet).'],
                  ['2', 'Pick Heads or Tails and enter a seed.'],
                  ['3', 'Hit Flip — Freighter signs the Soroban transaction.'],
                  ['4', 'Results are recorded on-chain. No backend.'],
                ].map(([n, t]) => (
                  <div key={n} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span style={{
                      background: 'rgba(34,197,94,0.1)',
                      border: '1px solid rgba(34,197,94,0.2)',
                      color: 'var(--green)',
                      borderRadius: 6,
                      padding: '1px 7px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                      fontWeight: 700,
                      flexShrink: 0,
                      marginTop: 2,
                    }}>{n}</span>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>{t}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}