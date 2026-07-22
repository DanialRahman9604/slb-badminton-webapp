import React, { useState } from 'react';
import { API_BASE } from '../config';

export default function BillSplitter() {
  const [sessionData, setSessionData] = useState({
    courtHours: 2,
    numCourts: 2,
    pricePerHour: 30,
    pricePerShuttle: 6,
    shuttlesUsed: 10
  });

  const [players, setPlayers] = useState([
    { name: 'Danial', minutesPlayed: 120 },
    { name: 'Alex', minutesPlayed: 120 },
    { name: 'Syaraf', minutesPlayed: 60 },
    { name: 'Chong', minutesPlayed: 120 }
  ]);

  const [newPlayer, setNewPlayer] = useState({ name: '', minutes: 120 });
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setSessionData(prev => ({ ...prev, [name]: parseFloat(value) || 0 }));
  };

  const addPlayer = () => {
    if (newPlayer.name.trim()) {
      setPlayers([...players, { name: newPlayer.name.trim(), minutesPlayed: Number(newPlayer.minutes) || 0 }]);
      setNewPlayer({ name: '', minutes: 120 });
    }
  };

  const handleNameKeyDown = (e) => {
    if (e.key === 'Enter') addPlayer();
  };

  const removePlayer = (index) => {
    setPlayers(players.filter((_, i) => i !== index));
  };

  // --- Live cost preview, computed client-side so the split is visible before generating the PDF ---
  const courtCost = sessionData.numCourts * sessionData.courtHours * sessionData.pricePerHour;
  const shuttleCost = sessionData.shuttlesUsed * sessionData.pricePerShuttle;
  const totalCost = courtCost + shuttleCost;
  const totalMinutes = players.reduce((sum, p) => sum + (Number(p.minutesPlayed) || 0), 0);
  const shares = players.map((p) => ({
    ...p,
    share: totalMinutes > 0 ? (Number(p.minutesPlayed) / totalMinutes) * totalCost : 0,
  }));

  const downloadInvoicePDF = async () => {
    setDownloading(true);
    setDownloadError('');
    try {
      const response = await fetch(`${API_BASE}/api/billing/calculate-and-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          players: players.map(p => ({ name: p.name, minutes_played: p.minutesPlayed })),
          court_hours: sessionData.courtHours,
          num_courts: sessionData.numCourts,
          price_per_hour: sessionData.pricePerHour,
          price_per_shuttle: sessionData.pricePerShuttle,
          shuttles_used: sessionData.shuttlesUsed
        })
      });

      if (!response.ok) throw new Error("Invoice generation error");

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const linkElement = document.createElement('a');
      linkElement.href = downloadUrl;
      linkElement.setAttribute('download', 'SLB_Session_Invoice.pdf');
      document.body.appendChild(linkElement);
      linkElement.click();
      linkElement.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      setDownloadError('Could not generate the invoice PDF. ' + err.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-2 mb-6">
        <span className="text-2xl">💸</span>
        <h2 className="font-display text-2xl tracking-wide uppercase">Session Cost Matrix</h2>
      </div>

      <div className="grid md:grid-cols-2 gap-6">

        {/* Left: Cost factors */}
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="font-display text-lg tracking-wide uppercase text-[var(--slb-accent-amber)] border-b border-white/10 pb-2 mb-4">
            Court Cost Factors
          </h3>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--slb-muted)] mb-1 uppercase tracking-wide">Number of Booked Courts</label>
              <input type="number" name="numCourts" value={sessionData.numCourts} onChange={handleInputChange} className="w-full" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--slb-muted)] mb-1 uppercase tracking-wide">Hours per Court</label>
              <input type="number" name="courtHours" value={sessionData.courtHours} onChange={handleInputChange} className="w-full" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--slb-muted)] mb-1 uppercase tracking-wide">Court Hourly Rate (RM)</label>
              <input type="number" name="pricePerHour" value={sessionData.pricePerHour} onChange={handleInputChange} className="w-full" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--slb-muted)] mb-1 uppercase tracking-wide">Shuttlecocks Expended</label>
              <input type="number" name="shuttlesUsed" value={sessionData.shuttlesUsed} onChange={handleInputChange} className="w-full" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--slb-muted)] mb-1 uppercase tracking-wide">Price Per Shuttlecock (RM)</label>
              <input type="number" name="pricePerShuttle" value={sessionData.pricePerShuttle} onChange={handleInputChange} className="w-full" />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/10 space-y-1 text-sm">
            <div className="flex justify-between text-[var(--slb-muted)]">
              <span>Court cost</span>
              <span className="stat-figure">RM {courtCost.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[var(--slb-muted)]">
              <span>Shuttlecock cost</span>
              <span className="stat-figure">RM {shuttleCost.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold pt-1">
              <span>Total session cost</span>
              <span className="stat-figure">RM {totalCost.toFixed(2)}</span>
            </div>
          </div>

          {downloadError && (
            <p className="text-xs font-mono text-[var(--slb-accent-crimson)] mt-3">{downloadError}</p>
          )}

          <button onClick={downloadInvoicePDF} disabled={downloading || players.length === 0} className="btn-secondary w-full mt-4">
            {downloading ? 'Compiling PDF...' : '📄 Compile Official Audit Invoice'}
          </button>
        </div>

        {/* Right: Attendance + live split */}
        <div className="glass-panel rounded-2xl p-5 flex flex-col">
          <h3 className="font-display text-lg tracking-wide uppercase text-[var(--slb-accent-amber)] border-b border-white/10 pb-2 mb-4">
            Attendance Tracking
          </h3>

          <div className="flex gap-2 mb-4">
            <input
              type="text"
              placeholder="Player name"
              value={newPlayer.name}
              onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
              onKeyDown={handleNameKeyDown}
              className="flex-grow"
            />
            <input
              type="number"
              placeholder="Mins"
              value={newPlayer.minutes}
              onChange={(e) => setNewPlayer({ ...newPlayer, minutes: e.target.value })}
              className="!w-20 text-center"
            />
            <button onClick={addPlayer} className="btn-primary">Add</button>
          </div>

          <div className="space-y-2 flex-grow overflow-y-auto max-h-64 mb-4">
            {shares.map((p, index) => (
              <div key={index} className="flex items-center justify-between bg-white/[0.03] p-2.5 rounded-lg border border-white/10 text-sm">
                <div>
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-[var(--slb-muted)] text-xs ml-2">({p.minutesPlayed} mins)</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="stat-figure text-xs">RM {p.share.toFixed(2)}</span>
                  <button onClick={() => removePlayer(index)} className="text-[var(--slb-accent-crimson)] hover:opacity-75 font-bold px-1">✕</button>
                </div>
              </div>
            ))}
            {players.length === 0 && (
              <p className="text-sm text-[var(--slb-muted)]">Add players to see their share of the session cost.</p>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 flex justify-between text-sm">
            <span className="text-[var(--slb-muted)]">Split by minutes played • estimate</span>
            <span className="stat-figure">RM {totalCost.toFixed(2)}</span>
          </div>
        </div>

      </div>
    </div>
  );
}