import { useState, useEffect, useCallback, useRef } from "react";

// ─── CONFIG ────────────────────────────────────────────────────────────────────
const CONTRACT_ADDRESS = "0xBd28063037B8e34319701054C7aD79DD735f4384";
const SEPOLIA_CHAIN_ID = "0xaa36a7";
const ETHERSCAN = "https://sepolia.etherscan.io/tx/";

const ABI = [
  {
    inputs: [{ internalType: "uint256", name: "_idNum", type: "uint256" }],
    name: "voting",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function"
  },
  {
    inputs: [],
    name: "candidateList",
    outputs: [{
      components: [
        { internalType: "uint256", name: "id", type: "uint256" },
        { internalType: "string", name: "name", type: "string" },
        { internalType: "uint256", name: "votecount", type: "uint256" }
      ],
      internalType: "struct votingDapp.candidate[3]",
      name: "",
      type: "tuple[3]"
    }],
    stateMutability: "view",
    type: "function"
  },
  {
    inputs: [{ internalType: "address", name: "", type: "address" }],
    name: "voterInfo",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function"
  }
];

// ─── ETHERS LOADER ─────────────────────────────────────────────────────────────
function loadEthers() {
  return new Promise((resolve, reject) => {
    if (window.ethers) { resolve(window.ethers); return; }
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/ethers/5.7.2/ethers.umd.min.js";
    s.onload = () => resolve(window.ethers);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

// ─── STYLES ────────────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Barlow+Condensed:wght@400;600;700;800&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #080b10;
    --surface: #0e1219;
    --card: #111620;
    --border: #1c2333;
    --accent: #00f5c4;
    --pink: #ff4f7b;
    --blue: #4f8eff;
    --text: #dde3f0;
    --muted: #4a5470;
    --mono: 'Space Mono', monospace;
    --display: 'Barlow Condensed', sans-serif;
  }

  .vd-root {
    font-family: var(--display);
    background: var(--bg);
    color: var(--text);
    min-height: 100vh;
    position: relative;
    overflow-x: hidden;
  }

  .vd-grid-bg {
    position: fixed; inset: 0;
    background-image:
      linear-gradient(rgba(0,245,196,0.025) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,245,196,0.025) 1px, transparent 1px);
    background-size: 44px 44px;
    pointer-events: none;
    z-index: 0;
  }

  .vd-glow {
    position: fixed;
    width: 500px; height: 500px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(0,245,196,0.06) 0%, transparent 70%);
    top: -100px; left: -100px;
    pointer-events: none;
    z-index: 0;
    animation: glowDrift 10s ease-in-out infinite alternate;
  }
  @keyframes glowDrift { to { transform: translate(120px, 80px); } }

  .vd-wrap {
    position: relative; z-index: 1;
    max-width: 680px;
    margin: 0 auto;
    padding: 48px 24px 100px;
  }

  /* ── HEADER ── */
  .vd-header { text-align: center; margin-bottom: 52px; }

  .vd-tag {
    display: inline-block;
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: var(--accent);
    border: 1px solid rgba(0,245,196,0.35);
    padding: 5px 14px;
    border-radius: 2px;
    margin-bottom: 20px;
  }

  .vd-title {
    font-size: clamp(3rem, 11vw, 5.5rem);
    font-weight: 800;
    line-height: 0.95;
    letter-spacing: -1px;
    background: linear-gradient(160deg, #dde3f0 40%, var(--accent));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 12px;
  }

  .vd-sub {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--muted);
    letter-spacing: 1px;
  }

  .vd-contract-pill {
    display: inline-flex; align-items: center; gap: 8px;
    margin-top: 16px;
    font-family: var(--mono); font-size: 10px;
    color: var(--muted);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 3px;
    padding: 6px 14px;
    letter-spacing: 1px;
  }
  .vd-contract-pill .cdot {
    width: 7px; height: 7px; border-radius: 50%;
    background: #627eea; box-shadow: 0 0 8px #627eea;
  }
  .vd-contract-pill .caddr { color: rgba(0,245,196,0.5); }

  /* ── STATUS BAR ── */
  .vd-status {
    display: flex; align-items: center; gap: 10px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 12px 16px;
    margin-bottom: 16px;
    font-family: var(--mono); font-size: 11px;
    min-height: 46px;
  }
  .vd-dot {
    width: 8px; height: 8px; border-radius: 50%;
    background: var(--muted); flex-shrink: 0;
    transition: background 0.3s, box-shadow 0.3s;
  }
  .vd-dot.green { background: var(--accent); box-shadow: 0 0 8px var(--accent); animation: pulse 2s infinite; }
  .vd-dot.red   { background: var(--pink);   box-shadow: 0 0 8px var(--pink); }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
  .vd-status-text { color: var(--muted); flex: 1; }

  /* ── WALLET PILL ── */
  .vd-wallet {
    font-family: var(--mono); font-size: 11px;
    color: var(--accent);
    background: rgba(0,245,196,0.06);
    border: 1px solid rgba(0,245,196,0.18);
    border-radius: 4px;
    padding: 8px 14px;
    margin-bottom: 20px;
    word-break: break-all;
    animation: fadeIn 0.4s ease;
  }
  @keyframes fadeIn { from{opacity:0;transform:translateY(-6px)} to{opacity:1;transform:translateY(0)} }

  /* ── CONNECT BTN ── */
  .vd-connect-btn {
    display: block; width: 100%;
    padding: 17px;
    background: transparent;
    border: 1.5px solid var(--accent);
    color: var(--accent);
    font-family: var(--mono); font-size: 12px;
    letter-spacing: 3px; text-transform: uppercase;
    cursor: pointer; border-radius: 5px;
    transition: background 0.2s, color 0.2s, box-shadow 0.2s, opacity 0.2s;
    margin-bottom: 40px;
    display: flex; align-items: center; justify-content: center; gap: 10px;
  }
  .vd-connect-btn:hover:not(:disabled) {
    background: var(--accent); color: var(--bg);
    box-shadow: 0 0 28px rgba(0,245,196,0.28);
  }
  .vd-connect-btn:disabled { opacity: 0.4; cursor: not-allowed; border-color: var(--border); color: var(--muted); }
  .vd-connect-btn.connected { border-color: rgba(0,245,196,0.3); color: var(--accent); opacity: 0.65; cursor: default; }

  /* ── SECTION LABEL ── */
  .vd-label {
    font-family: var(--mono); font-size: 10px;
    letter-spacing: 3px; color: var(--muted);
    text-transform: uppercase; margin-bottom: 14px;
  }

  /* ── ADD CANDIDATE ── */
  .vd-add-row {
    display: flex; gap: 10px; margin-bottom: 36px;
    flex-wrap: wrap;
  }
  .vd-input {
    flex: 1; min-width: 180px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 12px 16px;
    color: var(--text);
    font-family: var(--display); font-size: 15px; font-weight: 600;
    outline: none;
    transition: border-color 0.2s;
  }
  .vd-input:focus { border-color: var(--accent); }
  .vd-input::placeholder { color: var(--muted); }
  .vd-input:disabled { opacity: 0.4; cursor: not-allowed; }

  .vd-add-btn {
    background: var(--surface);
    border: 1px solid var(--accent);
    color: var(--accent);
    padding: 12px 20px;
    border-radius: 5px;
    font-family: var(--mono); font-size: 12px;
    cursor: pointer; white-space: nowrap;
    transition: background 0.2s, color 0.2s, box-shadow 0.2s;
    display: flex; align-items: center; gap: 8px;
  }
  .vd-add-btn:hover:not(:disabled) {
    background: var(--accent); color: var(--bg);
    box-shadow: 0 0 20px rgba(0,245,196,0.25);
  }
  .vd-add-btn:disabled { opacity: 0.35; cursor: not-allowed; }

  /* ── CANDIDATE CARDS ── */
  .vd-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
    gap: 14px;
    margin-bottom: 36px;
  }

  .vd-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 22px 18px 18px;
    position: relative; overflow: hidden;
    cursor: pointer;
    transition: border-color 0.2s, transform 0.15s, box-shadow 0.2s;
    animation: cardUp 0.4s ease both;
  }
  @keyframes cardUp { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }

  .vd-card::before {
    content: ''; position: absolute;
    top: 0; left: 0; right: 0; height: 2px;
    background: linear-gradient(90deg, var(--accent), transparent);
    opacity: 0; transition: opacity 0.2s;
  }
  .vd-card:hover:not(.vd-card--disabled)::before { opacity: 1; }
  .vd-card:hover:not(.vd-card--disabled) {
    border-color: rgba(0,245,196,0.3);
    transform: translateY(-2px);
  }
  .vd-card--selected {
    border-color: var(--accent) !important;
    box-shadow: 0 0 22px rgba(0,245,196,0.12);
  }
  .vd-card--selected::before { opacity: 1 !important; }
  .vd-card--disabled { cursor: default; pointer-events: none; }

  .vd-card-id {
    font-family: var(--mono); font-size: 10px;
    color: var(--muted); margin-bottom: 8px;
  }
  .vd-card-name {
    font-size: 1.35rem; font-weight: 700;
    letter-spacing: -0.3px; margin-bottom: 14px;
    line-height: 1.2;
  }
  .vd-card-votes {
    display: flex; align-items: baseline; gap: 5px;
  }
  .vd-vote-num {
    font-family: var(--mono); font-size: 2rem; font-weight: 700;
    color: var(--accent); line-height: 1;
  }
  .vd-vote-lbl {
    font-family: var(--mono); font-size: 10px; color: var(--muted);
  }
  .vd-bar-wrap {
    margin-top: 12px; height: 3px;
    background: var(--border); border-radius: 2px; overflow: hidden;
  }
  .vd-bar {
    height: 100%; background: var(--accent);
    border-radius: 2px;
    transition: width 0.9s cubic-bezier(.22,1,.36,1);
  }
  .vd-check {
    position: absolute; top: 12px; right: 12px;
    width: 20px; height: 20px; border-radius: 50%;
    background: var(--accent);
    display: flex; align-items: center; justify-content: center;
    opacity: 0; transition: opacity 0.2s;
  }
  .vd-card--selected .vd-check { opacity: 1; }

  /* skeleton */
  .vd-skeleton {
    height: 140px; border-radius: 10px;
    background: linear-gradient(90deg, var(--border) 25%, #1c2440 50%, var(--border) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.4s infinite;
  }
  @keyframes shimmer { from{background-position:200% 0} to{background-position:-200% 0} }

  /* ── VOTE SECTION ── */
  .vd-preview {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 14px 16px;
    font-family: var(--mono); font-size: 12px;
    color: var(--muted); margin-bottom: 14px;
    min-height: 48px; display: flex; align-items: center; gap: 8px;
  }
  .vd-preview .chosen { color: var(--accent); font-weight: 700; }

  .vd-voted-banner {
    background: rgba(0,245,196,0.06);
    border: 1px solid rgba(0,245,196,0.22);
    border-radius: 6px;
    padding: 14px; font-family: var(--mono); font-size: 12px;
    color: var(--accent); text-align: center;
    margin-bottom: 14px;
    animation: fadeIn 0.4s ease;
  }

  .vd-vote-btn {
    display: flex; align-items: center; justify-content: center; gap: 10px;
    width: 100%; padding: 17px;
    background: var(--accent); border: none;
    color: var(--bg);
    font-family: var(--mono); font-size: 13px; font-weight: 700;
    letter-spacing: 2px; text-transform: uppercase;
    cursor: pointer; border-radius: 5px;
    transition: opacity 0.2s, box-shadow 0.2s;
    box-shadow: 0 0 32px rgba(0,245,196,0.2);
  }
  .vd-vote-btn:hover:not(:disabled) { opacity: 0.88; box-shadow: 0 0 44px rgba(0,245,196,0.36); }
  .vd-vote-btn:disabled { background: var(--border); color: var(--muted); cursor: not-allowed; box-shadow: none; }

  .vd-tx-link {
    display: block; text-align: center; margin-top: 12px;
    font-family: var(--mono); font-size: 11px;
    color: var(--muted); text-decoration: none;
    transition: color 0.2s;
  }
  .vd-tx-link:hover { color: var(--accent); }
  .vd-tx-link span { text-decoration: underline; }

  /* ── SPINNER ── */
  .vd-spinner {
    width: 14px; height: 14px;
    border: 2px solid rgba(255,255,255,0.2);
    border-top-color: currentColor;
    border-radius: 50%;
    animation: spin 0.75s linear infinite;
    flex-shrink: 0;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* ── TOAST ── */
  .vd-toast {
    position: fixed; bottom: 28px; left: 50%;
    transform: translateX(-50%) translateY(80px);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 13px 22px;
    font-family: var(--mono); font-size: 12px; color: var(--text);
    z-index: 200;
    transition: transform 0.35s cubic-bezier(.22,1,.36,1), opacity 0.3s;
    opacity: 0; pointer-events: none;
    white-space: nowrap; max-width: 90vw;
    overflow: hidden; text-overflow: ellipsis;
  }
  .vd-toast.show { transform: translateX(-50%) translateY(0); opacity: 1; }
  .vd-toast.success { border-color: var(--accent); color: var(--accent); }
  .vd-toast.error   { border-color: var(--pink);   color: var(--pink); }
  .vd-toast.info    { border-color: var(--blue);    color: var(--blue); }
`;

// ─── TOAST HOOK ────────────────────────────────────────────────────────────────
function useToast() {
  const [toast, setToast] = useState({ msg: "", type: "info", show: false });
  const timerRef = useRef(null);

  const showToast = useCallback((msg, type = "info") => {
    clearTimeout(timerRef.current);
    setToast({ msg, type, show: true });
    if (type !== "loading") {
      timerRef.current = setTimeout(() => setToast(t => ({ ...t, show: false })), 4500);
    }
  }, []);

  return { toast, showToast };
}

// ─── CANDIDATE CARD ────────────────────────────────────────────────────────────
function CandidateCard({ candidate, selected, onSelect, disabled, animDelay }) {
  return (
    <div
      className={`vd-card ${selected ? "vd-card--selected" : ""} ${disabled ? "vd-card--disabled" : ""}`}
      style={{ animationDelay: `${animDelay}s` }}
      onClick={() => !disabled && onSelect(candidate.id, candidate.name)}
    >
      <div className="vd-card-id">CANDIDATE #{candidate.id}</div>
      <div className="vd-card-name">{candidate.name}</div>
      <div className="vd-card-votes">
        <span className="vd-vote-num">{candidate.votecount}</span>
        <span className="vd-vote-lbl">votes · {candidate.pct}%</span>
      </div>
      <div className="vd-bar-wrap">
        <div className="vd-bar" style={{ width: `${candidate.pct}%` }} />
      </div>
      <div className="vd-check">
        <svg viewBox="0 0 12 10" width="11" height="11" fill="none">
          <polyline points="1,5 4,9 11,1" stroke="#080b10" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

// ─── MAIN APP ──────────────────────────────────────────────────────────────────
export default function VoteDApp() {
  const [ethersLib, setEthersLib]     = useState(null);
  const [wallet, setWallet]           = useState(null);   // { address, provider, signer, contract }
  const [connecting, setConnecting]   = useState(false);
  const [status, setStatus]           = useState({ msg: "Waiting for wallet connection...", state: "idle" });
  const [candidates, setCandidates]   = useState(null);   // null = not loaded, [] = loaded
  const [loading, setLoading]         = useState(false);
  const [hasVoted, setHasVoted]       = useState(false);
  const [selectedId, setSelectedId]   = useState(null);
  const [selectedName, setSelectedName] = useState("");
  const [voting, setVoting]           = useState(false);
  const [txHash, setTxHash]           = useState("");
  const { toast, showToast }          = useToast();

  // Load ethers on mount
  useEffect(() => {
    loadEthers().then(setEthersLib).catch(() => showToast("Failed to load ethers.js", "error"));
  }, []);

  // ── helpers ────────────────────────────────────────────────────────────────
  async function getCandidates(contract) {
  const raw = await contract.candidateList();

  return raw.map((c) => ({
    id: Number(c.id),
    name: c.name,
    votecount: Number(c.votecount),
  }));
}

  function withPct(list) {
    const total = list.reduce((a, c) => a + c.votecount, 0);
    return list.map(c => ({ ...c, pct: total > 0 ? Math.round((c.votecount / total) * 100) : 0 }));
  }

  function errMsg(e) {
    return e?.info?.error?.message || e?.reason || e?.data?.message || e?.message || "Unknown error";
  }

  async function ensureSepolia() {
    const chainId = await window.ethereum.request({ method: "eth_chainId" });
    if (chainId !== SEPOLIA_CHAIN_ID) {
      showToast("Switching to Sepolia...", "info");
      try {
        await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: SEPOLIA_CHAIN_ID }] });
      } catch {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{ chainId: SEPOLIA_CHAIN_ID, chainName: "Sepolia Testnet", nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 }, rpcUrls: ["https://rpc.sepolia.org"], blockExplorerUrls: ["https://sepolia.etherscan.io"] }],
        });
      }
    }
  }

  // ── connect wallet ─────────────────────────────────────────────────────────
  async function connectWallet() {
    if (!ethersLib) { showToast("ethers.js not loaded yet", "error"); return; }
    if (!window.ethereum) { showToast("MetaMask not found! Install it from metamask.io", "error"); return; }

    setConnecting(true);
    setStatus({ msg: "Requesting wallet access...", state: "idle" });

    try {
      await window.ethereum.request({ method: "eth_requestAccounts" });
      await ensureSepolia();

      const provider = new ethersLib.providers.Web3Provider(window.ethereum);
      const signer   = provider.getSigner();
      const address  = await signer.getAddress();
      const contract = new ethersLib.Contract(CONTRACT_ADDRESS, ABI, signer);

      setWallet({ address, provider, signer, contract });
      setStatus({ msg: `Connected: ${address.slice(0,6)}...${address.slice(-4)}`, state: "connected" });
      showToast("Wallet connected!", "success");

      // Load candidates
      setLoading(true);
      const list = await getCandidates(contract);
      const voted = await contract.voterInfo(address).catch(() => false);
      setHasVoted(voted);
      setCandidates(withPct(list));
      setLoading(false);

    } catch (e) {
      setStatus({ msg: "Connection failed", state: "error" });
      showToast("Connection failed: " + errMsg(e), "error");
      setConnecting(false);
    }
  }

  // ── refresh candidates ─────────────────────────────────────────────────────
  async function refreshCandidates(contract, address) {
    const list = await getCandidates(contract);
    const voted = await contract.voterInfo(address).catch(() => false);
    setHasVoted(voted);
    setCandidates(withPct(list));
  }

  // ── cast vote ──────────────────────────────────────────────────────────────
  async function castVote() {
    if (selectedId === null) { showToast("Select a candidate first", "error"); return; }
    if (!wallet)             { showToast("Connect wallet first", "error"); return; }

    setVoting(true);
    setStatus({ msg: "Waiting for MetaMask confirmation...", state: "idle" });
    showToast("Confirm vote in MetaMask...", "info");

    try {
      const tx = await wallet.contract.voting(selectedId);
      showToast("Vote sent! Waiting for confirmation...", "info");
      setStatus({ msg: "Mining transaction...", state: "idle" });
      const receipt = await tx.wait();

      setHasVoted(true);
      setTxHash(receipt.transactionHash);
      setStatus({ msg: "Vote confirmed ✓", state: "connected" });
      showToast("✓ Vote confirmed on-chain!", "success");
      await refreshCandidates(wallet.contract, wallet.address);

    } catch (e) {
      const msg = errMsg(e).toLowerCase();
      if (msg.includes("second time") || msg.includes("already")) {
        setHasVoted(true);
        showToast("You have already voted!", "error");
        setStatus({ msg: "Already voted", state: "connected" });
        await refreshCandidates(wallet.contract, wallet.address);
      } else if (msg.includes("user rejected") || msg.includes("user denied")) {
        showToast("Transaction rejected", "error");
        setStatus({ msg: "Transaction cancelled", state: "error" });
      } else {
        showToast("Error: " + errMsg(e).slice(0, 90), "error");
        setStatus({ msg: "Transaction failed", state: "error" });
      }
    } finally {
      setVoting(false);
    }
  }

  // ── account / chain changes ────────────────────────────────────────────────
  useEffect(() => {
    if (!window.ethereum) return;
    const reload = () => window.location.reload();
    window.ethereum.on("accountsChanged", reload);
    window.ethereum.on("chainChanged", reload);
    return () => {
      window.ethereum.removeListener("accountsChanged", reload);
      window.ethereum.removeListener("chainChanged", reload);
    };
  }, []);

  const short = (addr) => addr ? `${addr.slice(0,6)}...${addr.slice(-4)}` : "";

  return (
    <>
      <style>{css}</style>

      <div className="vd-root">
        <div className="vd-grid-bg" />
        <div className="vd-glow" />

        <div className="vd-wrap">

          {/* HEADER */}
          <header className="vd-header">
            <div className="vd-tag">⬡ Sepolia Testnet</div>
            <h1 className="vd-title">VoteDApp</h1>
            <p className="vd-sub">// decentralized voting · ethereum</p>
            <div className="vd-contract-pill">
              <span className="cdot" />
              CONTRACT
              <span className="caddr">{CONTRACT_ADDRESS.slice(0,6)}...{CONTRACT_ADDRESS.slice(-4)}</span>
            </div>
          </header>

          {/* STATUS */}
          <div className="vd-status">
            <div className={`vd-dot ${status.state === "connected" ? "green" : status.state === "error" ? "red" : ""}`} />
            <span className="vd-status-text">{status.msg}</span>
          </div>

          {/* WALLET PILL */}
          {wallet && (
            <div className="vd-wallet">⬡ {wallet.address}</div>
          )}

          {/* CONNECT */}
          <button
            className={`vd-connect-btn ${wallet ? "connected" : ""}`}
            onClick={connectWallet}
            disabled={connecting && !wallet}
          >
            {connecting && !wallet ? <span className="vd-spinner" /> : null}
            {wallet ? "✓ Connected" : connecting ? "Connecting..." : "▶ Connect MetaMask"}
          </button>

          {/* CANDIDATES */}
          <p className="vd-label">// Cast your vote</p>
          <div className="vd-grid">
            {candidates === null || loading ? (
              [0, 1, 2].map(i => <div key={i} className="vd-skeleton" style={{ animationDelay: `${i * 0.1}s` }} />)
            ) : candidates.length === 0 ? (
              <div style={{ gridColumn: "1/-1", textAlign: "center", padding: "48px 0", color: "var(--muted)", fontFamily: "var(--mono)", fontSize: 12 }}>
                No candidates yet. Add one above.
              </div>
            ) : (
              candidates.map((c, i) => (
                <CandidateCard
                  key={c.id}
                  candidate={c}
                  selected={selectedId === c.id}
                  disabled={hasVoted || !wallet}
                  animDelay={i * 0.07}
                  onSelect={(id, name) => { setSelectedId(id); setSelectedName(name); }}
                />
              ))
            )}
          </div>

          {/* VOTE SECTION */}
          <div>
            {hasVoted ? (
              <div className="vd-voted-banner">✓ You have already voted in this election</div>
            ) : (
              <div className="vd-preview">
                {selectedId !== null
                  ? <span>Voting for: <span className="chosen">{selectedName}</span> &nbsp;(ID #{selectedId})</span>
                  : <span>{wallet ? "← Select a candidate to vote" : "Connect wallet then select a candidate"}</span>
                }
              </div>
            )}

            <button
              className="vd-vote-btn"
              onClick={castVote}
              disabled={voting || hasVoted || selectedId === null || !wallet}
            >
              {voting ? <><span className="vd-spinner" /> Sending Transaction...</> : hasVoted ? "✓ Vote Cast" : "Cast Vote"}
            </button>

            {txHash && (
              <a className="vd-tx-link" href={`${ETHERSCAN}${txHash}`} target="_blank" rel="noreferrer">
                View transaction on <span>Sepolia Etherscan ↗</span>
              </a>
            )}
          </div>

        </div>
      </div>

      {/* TOAST */}
      <div className={`vd-toast ${toast.show ? "show" : ""} ${toast.type}`}>
        {toast.msg}
      </div>
    </>
  );
}
