import React, { useState, useEffect, useRef, useCallback } from 'react';
import GameManager from './pages/GameManager';
import Marketplace from './pages/Marketplace';
import PlayerAnalysis from './pages/PlayerAnalysis';
import BillSplitter from './pages/BillSplitter';
import logoImg from './assets/slb-logo.jpeg';

// --- Tracks pointer position as fractions (0–1) of the viewport, ---
// --- throttled to animation frames and disabled under reduced motion. ---
function usePointerFraction() {
  const [pos, setPos] = useState({ x: 0.5, y: 0.28 });
  const frame = useRef(null);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced.current) return;

    const handleMove = (e) => {
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        setPos({
          x: e.clientX / window.innerWidth,
          y: e.clientY / window.innerHeight,
        });
        frame.current = null;
      });
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMove);
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, []);

  return pos;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('games');
  const [isAnimating, setIsAnimating] = useState(false);
  const [displayTab, setDisplayTab] = useState('games');
  const pointer = usePointerFraction();

  const handleTabChange = useCallback((tabId) => {
    setActiveTab((current) => {
      if (tabId === current) return current;
      setIsAnimating(true);
      setTimeout(() => {
        setDisplayTab(tabId);
        setIsAnimating(false);
      }, 300);
      return tabId;
    });
  }, []);

  const tabs = [
    { id: 'games', label: 'Match Center', icon: '🏸' },
    { id: 'billing', label: 'Cost Matrix', icon: '💸' },
    { id: 'coaching', label: 'AI Analytics', icon: '⚡' },
    { id: 'shop', label: 'Club Gear', icon: '🛍️' },
  ];

  // Mouse-driven spotlight, expressed as SVG gradient fractions (0–1)
  const spotX = pointer.x;
  const spotY = pointer.y;

  return (
    <div className="min-h-screen bg-[var(--slb-bg)] text-[var(--slb-text)] font-sans selection:bg-[var(--slb-accent-lime)]/30 overflow-hidden relative">

      {/* --- COURT FLOOR: line markings revealed by a mouse-tracked floodlight --- */}
      <svg className="fixed inset-0 z-0 pointer-events-none w-full h-full" preserveAspectRatio="none">
        <defs>
          <pattern id="courtGrid" width="240" height="520" patternUnits="userSpaceOnUse">
            <rect x="12" y="12" width="216" height="496" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <rect x="34" y="12" width="172" height="496" fill="none" stroke="currentColor" strokeWidth="1" />
            <line x1="12" y1="260" x2="228" y2="260" stroke="currentColor" strokeWidth="1.4" />
            <line x1="120" y1="12" x2="120" y2="205" stroke="currentColor" strokeWidth="1" />
            <line x1="120" y1="315" x2="120" y2="508" stroke="currentColor" strokeWidth="1" />
            <line x1="12" y1="94" x2="228" y2="94" stroke="currentColor" strokeWidth="1" />
            <line x1="12" y1="426" x2="228" y2="426" stroke="currentColor" strokeWidth="1" />
          </pattern>
          <radialGradient id="spotlightGradient" cx={spotX} cy={spotY} r="0.28" gradientUnits="objectBoundingBox">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="55%" stopColor="white" stopOpacity="0.65" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="spotlightMask">
            <rect width="100%" height="100%" fill="url(#spotlightGradient)" />
          </mask>
        </defs>
        {/* faint baseline markings, always present */}
        <rect width="100%" height="100%" fill="url(#courtGrid)" opacity="0.03" className="text-[var(--slb-accent-lime)]" />
        {/* bright markings, only where the floodlight falls */}
        <rect width="100%" height="100%" fill="url(#courtGrid)" opacity="0.22" className="text-[var(--slb-accent-lime)]" mask="url(#spotlightMask)" />
      </svg>

      {/* --- FLOODLIGHT GLOW + SLOW AMBER/CRIMSON HAZE --- */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div
          className="absolute w-[46vw] h-[46vw] rounded-full blur-[110px] bg-[var(--slb-accent-lime)]/10 transition-transform duration-300 ease-out"
          style={{ left: `calc(${spotX * 100}% - 23vw)`, top: `calc(${spotY * 100}% - 23vw)` }}
        />
        <div className="absolute top-[-15%] right-[-12%] w-[38vw] h-[38vw] bg-[var(--slb-accent-amber)]/10 rounded-full blur-[100px] animate-court-drift" />
        <div className="absolute bottom-[-20%] left-[10%] w-[42vw] h-[42vw] bg-[var(--slb-accent-crimson)]/8 rounded-full blur-[120px] animate-court-drift animation-delay-3000" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:26px_26px]" />
      </div>

      {/* --- FLOATING NAVIGATION --- */}
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-4xl px-4 flex justify-center">
        <nav className="glass-panel p-2 rounded-full flex items-center gap-2 shadow-2xl shadow-black/50 border border-white/10 backdrop-blur-2xl">

          <div className="flex items-center gap-3 pr-6 pl-2 border-r border-white/10">
            <div className="relative">
              <img
                src={logoImg}
                alt="Sunday League Badminton logo"
                className="w-10 h-10 rounded-full object-cover shadow-[0_0_15px_rgba(212,255,63,0.25)]"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[var(--slb-accent-crimson)] border-2 border-[var(--slb-bg)] animate-pulse" />
            </div>
            <div className="hidden md:flex flex-col leading-none">
              <span className="font-display text-base tracking-wider text-[var(--slb-accent-lime)] uppercase">
                Sunday League
              </span>
              <span className="text-[10px] font-mono tracking-[0.2em] text-[var(--slb-muted)] uppercase">
                Badminton Club
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`relative px-4 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 ease-out group overflow-hidden ${
                    isActive ? 'text-[var(--slb-bg)]' : 'text-[var(--slb-muted)] hover:text-[var(--slb-text)]'
                  }`}
                >
                  {isActive && (
                    <div className="absolute inset-0 bg-[var(--slb-accent-lime)] rounded-full -z-10 shadow-[0_0_18px_rgba(212,255,63,0.45)]" />
                  )}
                  <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-full -z-10" />

                  <div className="flex items-center gap-2">
                    <span className={`text-base transition-transform duration-300 ${isActive ? 'scale-110' : 'grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100'}`}>
                      {tab.icon}
                    </span>
                    <span className="hidden sm:block font-display tracking-wide uppercase text-xs">{tab.label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* --- CONTENT --- */}
      <main className="relative z-10 pt-36 pb-20 px-6 min-h-screen flex flex-col items-center">
        <div className="w-full max-w-6xl">
          <div className={`transition-all duration-300 ease-in-out transform ${
            isAnimating ? 'opacity-0 scale-95 translate-y-4 filter blur-sm' : 'opacity-100 scale-100 translate-y-0 filter blur-0'
          }`}>
            {displayTab === 'games' && <GameManager />}
            {displayTab === 'billing' && <BillSplitter />}
            {displayTab === 'coaching' && <PlayerAnalysis />}
            {displayTab === 'shop' && <Marketplace />}
          </div>
        </div>
      </main>

      {/* --- SCOREBOARD STATUS BAR --- */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
        <div className="glass-panel px-4 py-2 rounded-full flex items-center gap-3 text-[10px] font-mono tracking-widest uppercase text-[var(--slb-muted)]">
          <div className="w-2 h-2 rounded-full bg-[var(--slb-accent-crimson)] animate-pulse shadow-[0_0_10px_rgba(255,77,94,0.6)]" />
          <span className="text-[var(--slb-text)]">Live</span> • SLB Core v2.1
        </div>
      </div>

    </div>
  );
}