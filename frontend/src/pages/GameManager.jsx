import React, { useState, useEffect } from 'react';
import { API_BASE } from '../config';

export default function GameManager() {
  const [players, setPlayers] = useState([]);
  const [inputName, setInputName] = useState('');
  const [matchFormat, setMatchFormat] = useState('doubles'); // singles or doubles
  const [courtsAvailable, setCourtsAvailable] = useState(2);
  const [matches, setMatches] = useState([]);
  const [benchPlayers, setBenchPlayers] = useState([]);
  const [queuedForCourt, setQueuedForCourt] = useState(0); // full groups waiting on a free court
  const [notice, setNotice] = useState('');

  // --- Leaderboard state ---
  // `scoreboard` always holds exactly what the backend returned for the
  // currently selected scope (season or a specific day) — it is replaced,
  // not merged, whenever the scope changes, so switching to "Today" can't
  // show stale season numbers for someone who didn't play today.
  const [scoreView, setScoreView] = useState('season'); // 'season' | 'daily'
  const [scoreboard, setScoreboard] = useState({});
  const [scoreboardLoading, setScoreboardLoading] = useState(false);
  const [scoreboardError, setScoreboardError] = useState('');
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [editDraft, setEditDraft] = useState({ wins: 0, points: 0 });

  const loadScoreboard = async (scope) => {
    setScoreboardLoading(true);
    setScoreboardError('');
    try {
      const res = await fetch(`${API_BASE}/api/games/scoreboard?scope=${scope}`);
      if (!res.ok) throw new Error(`Server responded ${res.status}`);
      const data = await res.json();
      setScoreboard(data.scoreboard || {});
    } catch (err) {
      console.error('Failed to load leaderboard from server', err);
      setScoreboardError('Could not load the leaderboard from the server.');
    } finally {
      setScoreboardLoading(false);
    }
  };

  useEffect(() => {
    loadScoreboard(scoreView);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoreView]);

  const addPlayer = () => {
    const name = inputName.trim();
    if (!name) return;
    if (players.includes(name)) {
      setNotice(`"${name}" is already registered.`);
      return;
    }
    setPlayers([...players, name]);
    setInputName('');
    setNotice('');
  };

  const handleNameKeyDown = (e) => {
    if (e.key === 'Enter') addPlayer();
  };

  const removePlayer = (name) => {
    // Only removes them from today's roster — their leaderboard history is
    // untouched. Use the leaderboard's own delete control to clear stats.
    setPlayers((prev) => prev.filter((p) => p !== name));
  };

  const generateMatchmaking = () => {
    const groupSize = matchFormat === 'doubles' ? 4 : 2;
    const courts = Math.max(1, Number(courtsAvailable) || 1);

    if (players.length < groupSize) {
      setNotice(`Need at least ${groupSize} shuttlers registered for ${matchFormat} format.`);
      setMatches([]);
      setBenchPlayers([]);
      setQueuedForCourt(0);
      return;
    }

    const shuffled = [...players].sort(() => 0.5 - Math.random());
    const groupsAvailable = Math.floor(shuffled.length / groupSize); // full groups the roster can form
    const matchesToPlay = Math.min(groupsAvailable, courts); // capped by physical courts

    const currentMatches = [];
    let i = 0;
    for (let c = 0; c < matchesToPlay; c++, i += groupSize) {
      currentMatches.push({
        id: `court-${c}`,
        teamA: matchFormat === 'doubles' ? [shuffled[i], shuffled[i + 1]] : [shuffled[i]],
        teamB: matchFormat === 'doubles' ? [shuffled[i + 2], shuffled[i + 3]] : [shuffled[i + 1]],
        scoreA: '',
        scoreB: '',
        completed: false,
      });
    }

    const queuedGroups = Math.max(0, groupsAvailable - matchesToPlay);
    const queuedPlayerCount = queuedGroups * groupSize;

    setMatches(currentMatches);
    // players in a full group that just couldn't get a court are "queued", not "resting"
    setBenchPlayers(shuffled.slice(i + queuedPlayerCount));
    setQueuedForCourt(queuedGroups);
    setNotice(matchesToPlay === 0 ? 'No courts available — increase Courts Available to schedule a match.' : '');
  };

  const updateScore = (id, team, value) => {
    setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, [team]: value } : m)));
  };

  const confirmResult = async (id) => {
    const match = matches.find((m) => m.id === id);
    if (!match || match.completed) return;

    const a = Number(match.scoreA);
    const b = Number(match.scoreB);
    if (match.scoreA === '' || match.scoreB === '' || a === b) {
      setNotice('Enter two different scores before confirming a result.');
      return;
    }

    setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, completed: true, syncing: true } : m)));
    setNotice('');

    const scorePayload = [
      ...match.teamA.map((name) => ({ player_name: name, points_scored: a, is_winner: a > b })),
      ...match.teamB.map((name) => ({ player_name: name, points_scored: b, is_winner: b > a })),
    ];

    try {
      const res = await fetch(`${API_BASE}/api/games/submit-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scorePayload),
      });
      if (!res.ok) throw new Error(`Server responded ${res.status}`);
      const data = await res.json();
      // Backend returns both scopes in one response — adopt whichever
      // matches what's currently on screen so the board updates instantly
      // without needing a second round trip.
      setScoreboard(scoreView === 'daily' ? data.daily : data.season);
    } catch (err) {
      console.error('Failed to sync match result to server', err);
      setNotice('Result recorded, but syncing to the server failed — the leaderboard may be out of date until you retry.');
    } finally {
      setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, syncing: false } : m)));
    }
  };

  // --- Leaderboard editing / deleting ---
  const startEdit = (name, stats) => {
    setEditingPlayer(name);
    setEditDraft({ wins: stats.wins, points: stats.points });
  };

  const cancelEdit = () => setEditingPlayer(null);

  const saveEdit = async (name) => {
    try {
      const res = await fetch(`${API_BASE}/api/games/scoreboard/${encodeURIComponent(name)}?scope=${scoreView}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wins: Number(editDraft.wins) || 0, points: Number(editDraft.points) || 0 }),
      });
      if (!res.ok) throw new Error(`Server responded ${res.status}`);
      const data = await res.json();
      setScoreboard((prev) => ({ ...prev, [name]: data.record }));
      setEditingPlayer(null);
    } catch (err) {
      console.error('Failed to save leaderboard edit', err);
      setNotice(`Could not save the edit for ${name}.`);
    }
  };

  const deleteRecord = async (name) => {
    if (!window.confirm(`Remove ${name} from the leaderboard? This clears both their season and daily stats.`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/games/scoreboard/${encodeURIComponent(name)}?scope=all`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(`Server responded ${res.status}`);
      setScoreboard((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    } catch (err) {
      console.error('Failed to delete leaderboard record', err);
      setNotice(`Could not delete the record for ${name}.`);
    }
  };

  // Leaderboard rows = anyone on today's roster OR anyone with a fetched
  // record, each defaulting to 0/0 — no separate "seeding" step needed.
  const leaderboardEntries = Array.from(new Set([...players, ...Object.keys(scoreboard)]))
    .map((name) => ({ name, wins: scoreboard[name]?.wins ?? 0, points: scoreboard[name]?.points ?? 0 }))
    .sort((a, b) => b.wins - a.wins || b.points - a.points);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-2 border-b border-white/10 pb-4 mb-5">
          <span className="text-2xl">🏆</span>
          <h2 className="font-display text-2xl tracking-wide uppercase">
            Court Matchmaker <span className="text-[var(--slb-accent-lime)]">&amp; Live Board</span>
          </h2>
        </div>

        {/* Registration */}
        <div className="flex flex-col sm:flex-row gap-2 mb-3">
          <input
            type="text"
            value={inputName}
            onChange={(e) => setInputName(e.target.value)}
            onKeyDown={handleNameKeyDown}
            placeholder="Enter shuttler name..."
            className="flex-grow"
          />
          <button onClick={addPlayer} className="btn-primary">Add Shuttler</button>
        </div>

        {notice && (
          <p className="text-xs font-mono text-[var(--slb-accent-crimson)] mb-4">{notice}</p>
        )}

        {/* Registered players */}
        <div className="mb-6">
          <span className="badge">Registered Shuttlers • {players.length}</span>
          <div className="mt-3">
            {players.length === 0 ? (
              <p className="text-sm text-[var(--slb-muted)]">
                No shuttlers registered yet — add names above to build today's roster.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {players.map((name) => (
                  <span
                    key={name}
                    className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full pl-3 pr-1.5 py-1 text-sm"
                  >
                    {name}
                    <button
                      onClick={() => removePlayer(name)}
                      className="w-5 h-5 flex items-center justify-center rounded-full text-[var(--slb-muted)] hover:text-[var(--slb-accent-crimson)] hover:bg-white/10 transition"
                      aria-label={`Remove ${name} from today's roster`}
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4 bg-white/[0.03] border border-white/10 p-3 rounded-xl">
          <div className="flex gap-2">
            <select value={matchFormat} onChange={(e) => setMatchFormat(e.target.value)} className="sm:w-44">
              <option value="singles">Singles Format</option>
              <option value="doubles">Doubles Format</option>
            </select>
            <div className="flex items-center gap-2">
              <label htmlFor="courtsAvailable" className="text-xs text-[var(--slb-muted)] uppercase tracking-wide whitespace-nowrap">
                Courts
              </label>
              <input
                id="courtsAvailable"
                type="number"
                min="1"
                value={courtsAvailable}
                onChange={(e) => setCourtsAvailable(e.target.value)}
                className="!w-16 !p-2 text-center"
              />
            </div>
          </div>
          <button onClick={generateMatchmaking} className="btn-secondary">⚡ Roll Matchups</button>
        </div>

        {(benchPlayers.length > 0 || queuedForCourt > 0) && (
          <div className="text-xs font-mono text-[var(--slb-muted)] mb-6 space-y-1">
            {queuedForCourt > 0 && (
              <p>
                <span className="text-[var(--slb-accent-amber)]">
                  {queuedForCourt} more match{queuedForCourt > 1 ? 'es' : ''} worth of players
                </span>{' '}
                waiting for a free court — add more courts or rotate them in next round.
              </p>
            )}
            {benchPlayers.length > 0 && (
              <p>Resting this round: {benchPlayers.join(', ')}</p>
            )}
          </div>
        )}

        {/* Live courts */}
        {matches.length > 0 && (
          <div className="grid md:grid-cols-2 gap-4 mb-8">
            {matches.map((m, idx) => (
              <div key={m.id} className="modern-card p-4 relative">
                <span className="absolute top-3 right-3 badge">Court {idx + 1}</span>
                <div className="text-center font-semibold my-2 pr-16">
                  <span className="text-[var(--slb-accent-lime)]">{m.teamA.join(' + ')}</span>
                  <span className="text-[var(--slb-muted)] mx-2 font-normal">vs</span>
                  <span className="text-[var(--slb-accent-crimson)]">{m.teamB.join(' + ')}</span>
                </div>

                <div className="flex items-center justify-center gap-2 mt-3">
                  <input
                    type="number"
                    min="0"
                    value={m.scoreA}
                    disabled={m.completed}
                    onChange={(e) => updateScore(m.id, 'scoreA', e.target.value)}
                    className="!w-16 !p-2 text-center"
                  />
                  <span className="text-[var(--slb-muted)] text-sm">–</span>
                  <input
                    type="number"
                    min="0"
                    value={m.scoreB}
                    disabled={m.completed}
                    onChange={(e) => updateScore(m.id, 'scoreB', e.target.value)}
                    className="!w-16 !p-2 text-center"
                  />
                </div>

                <button
                  onClick={() => confirmResult(m.id)}
                  disabled={m.completed}
                  className="btn-ghost w-full mt-3 !py-1.5 text-xs"
                >
                  {m.syncing ? 'Syncing...' : m.completed ? '✓ Result Recorded' : 'Confirm Result'}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Leaderboard */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="badge">Leaderboard</span>
            <div className="flex gap-1 bg-white/[0.03] border border-white/10 rounded-full p-1">
              {['season', 'daily'].map((view) => (
                <button
                  key={view}
                  onClick={() => setScoreView(view)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide transition ${
                    scoreView === view
                      ? 'bg-[var(--slb-accent-lime)] text-[#0a1410]'
                      : 'text-[var(--slb-muted)] hover:text-[var(--slb-text)]'
                  }`}
                >
                  {view === 'season' ? 'Season' : 'Today'}
                </button>
              ))}
            </div>
          </div>

          {scoreboardError && (
            <p className="text-xs font-mono text-[var(--slb-accent-crimson)] mb-2">{scoreboardError}</p>
          )}

          <div className="modern-card p-4 divide-y divide-white/5">
            {scoreboardLoading ? (
              <p className="text-sm text-[var(--slb-muted)] py-2">Loading...</p>
            ) : leaderboardEntries.length === 0 ? (
              <p className="text-sm text-[var(--slb-muted)] py-2">
                {scoreView === 'daily' ? 'No matches recorded today yet.' : 'No results recorded yet.'}
              </p>
            ) : (
              leaderboardEntries.map(({ name, wins, points }) => (
                <div key={name} className="flex items-center justify-between py-2 text-sm gap-3">
                  <span className="truncate">{name}</span>

                  {editingPlayer === name ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        value={editDraft.wins}
                        onChange={(e) => setEditDraft({ ...editDraft, wins: e.target.value })}
                        className="!w-14 !p-1.5 text-center text-xs"
                        aria-label={`Edit ${name} wins`}
                      />
                      <span className="text-[var(--slb-muted)] text-xs">W</span>
                      <input
                        type="number"
                        value={editDraft.points}
                        onChange={(e) => setEditDraft({ ...editDraft, points: e.target.value })}
                        className="!w-16 !p-1.5 text-center text-xs"
                        aria-label={`Edit ${name} points`}
                      />
                      <span className="text-[var(--slb-muted)] text-xs">pts</span>
                      <button onClick={() => saveEdit(name)} className="text-[var(--slb-accent-lime)] text-xs font-bold px-1">
                        Save
                      </button>
                      <button onClick={cancelEdit} className="text-[var(--slb-muted)] text-xs px-1">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="stat-figure text-xs">{wins}W • {points}pts</span>
                      <button
                        onClick={() => startEdit(name, { wins, points })}
                        className="text-[var(--slb-muted)] hover:text-[var(--slb-accent-amber)]"
                        aria-label={`Edit ${name}`}
                        title="Edit"
                      >
                        ✎
                      </button>
                      <button
                        onClick={() => deleteRecord(name)}
                        className="text-[var(--slb-muted)] hover:text-[var(--slb-accent-crimson)]"
                        aria-label={`Delete ${name}`}
                        title="Delete"
                      >
                        🗑
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}