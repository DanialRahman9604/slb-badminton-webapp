import React, { useState } from 'react';
import { API_BASE } from '../config';
import { Radar } from 'react-chartjs-2';
import { Chart as ChartJS, RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend } from 'chart.js';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

export default function PlayerAnalysis() {
  const [metrics, setMetrics] = useState({ attack: 5, net_play: 5, defense: 5, pace_drive: 5, tactical_iq: 5 });
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [aiError, setAiError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSlider = (axis, value) => {
    setMetrics(prev => ({ ...prev, [axis]: parseInt(value) }));
  };

  const submitToGemini = async () => {
    setLoading(true);
    setAiError('');
    setAiAnalysis('');
    try {
      const response = await fetch(`${API_BASE}/api/coaching/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ player_name: "Active Shuttler", ...metrics })
      });
      if (!response.ok) throw new Error(`Server responded ${response.status}`);
      const data = await response.json();
      if (!data.insights) throw new Error('No insights returned');
      setAiAnalysis(data.insights);
    } catch (err) {
      console.error("AI integration processing error", err);
      setAiError('Could not reach the coaching AI right now. Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  const chartData = {
    labels: ['Attack (Rear)', 'Net Play (Front)', 'Defense (Resilience)', 'Pace & Drive (Mid)', 'Tactical IQ'],
    datasets: [{
      label: 'Player Attribute Matrix',
      data: [metrics.attack, metrics.net_play, metrics.defense, metrics.pace_drive, metrics.tactical_iq],
      backgroundColor: 'rgba(232, 168, 87, 0.2)',
      borderColor: 'rgba(232, 168, 87, 1)',
      pointBackgroundColor: 'rgba(232, 168, 87, 1)',
      borderWidth: 2,
    }]
  };

  const chartOptions = {
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      r: {
        angleLines: { color: 'rgba(255,255,255,0.08)' },
        grid: { color: 'rgba(255,255,255,0.08)' },
        pointLabels: { color: '#8fa394', font: { size: 11 } },
        ticks: { color: '#8fa394', backdropColor: 'transparent', stepSize: 2 },
        suggestedMin: 0,
        suggestedMax: 10,
      },
    },
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-2 mb-6">
        <span className="text-2xl">🏸</span>
        <h2 className="font-display text-2xl tracking-wide uppercase">Coaching Dashboard &amp; AI Matrix</h2>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Left: controls */}
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg tracking-wide uppercase text-[var(--slb-accent-amber)]">
            Evaluate Performance (1–10)
          </h3>
          {Object.keys(metrics).map(key => (
            <div key={key} className="flex flex-col">
              <label className="capitalize text-sm text-[var(--slb-muted)] mb-1">
                {key.replace('_', ' ')}: <span className="text-[var(--slb-text)] font-semibold">{metrics[key]}</span>
              </label>
              <input
                type="range" min="1" max="10" value={metrics[key]}
                onChange={(e) => handleSlider(key, e.target.value)}
                className="w-full accent-[var(--slb-accent-amber)] !p-0 !bg-transparent !border-none"
              />
            </div>
          ))}
          <button onClick={submitToGemini} disabled={loading} className="btn-secondary w-full mt-2">
            {loading ? 'Generating Strategy Insights...' : 'Synchronize & Analyze Matrix'}
          </button>
          {aiError && (
            <p className="text-xs font-mono text-[var(--slb-accent-crimson)]">{aiError}</p>
          )}
        </div>

        {/* Right: chart */}
        <div className="glass-panel rounded-2xl p-6 flex flex-col justify-center items-center">
          <div className="w-full h-80">
            <Radar data={chartData} options={chartOptions} />
          </div>
        </div>
      </div>

      {aiAnalysis && (
        <div className="mt-8 modern-card p-6 border-l-4 border-l-[var(--slb-accent-amber)]">
          <h4 className="font-display text-lg tracking-wide uppercase text-[var(--slb-accent-amber)] mb-2">
            💡 AI Grounded Coaching Insights
          </h4>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--slb-text)]">{aiAnalysis}</p>
        </div>
      )}
    </div>
  );
}