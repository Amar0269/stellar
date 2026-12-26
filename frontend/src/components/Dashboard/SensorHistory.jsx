import React, { useEffect, useMemo, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';

function SensorHistory({ type, unit = '' }) {
  const [readings, setReadings] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(`${API}/api/data/readings?type=${encodeURIComponent(type)}&limit=100`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'History unavailable.');
        if (active) { setReadings(result.readings); setError(''); }
      } catch (err) { if (active) setError(err.message); }
    };
    load();
    const timer = setInterval(load, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [type]);

  const chart = useMemo(() => {
    if (!readings.length) return '';
    const values = readings.map((item) => item.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const spread = max - min || 1;
    return values.map((value, index) => `${(index / Math.max(values.length - 1, 1)) * 960},${180 - ((value - min) / spread) * 160 - 10}`).join(' ');
  }, [readings]);

  const exportCsv = () => {
    const rows = [['timestamp', 'deviceId', 'roomId', 'type', 'value'], ...readings.map((item) => [item.timestamp, item.deviceId, item.roomId, item.type, item.value])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `stellar-${type}-readings.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-5">
    <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-gray-800">Recent history</h2><p className="mt-0.5 text-xs text-gray-400">Latest {readings.length} readings across registered devices</p></div><button onClick={exportCsv} disabled={!readings.length} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 disabled:opacity-40">Export CSV</button></div>
    {error ? <p className="py-10 text-center text-sm text-gray-400">{error}</p> : readings.length ? <><div className="overflow-hidden rounded-xl bg-orange-50/40"><svg viewBox="0 0 960 200" role="img" aria-label={`${type} sensor readings history`} className="h-48 w-full"><line x1="0" y1="180" x2="960" y2="180" stroke="#e5e7eb" strokeWidth="1" /><polyline fill="none" stroke="#f97316" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={chart} /></svg></div><div className="mt-3 grid grid-cols-2 gap-2 text-xs text-gray-500 sm:grid-cols-4"><span>Latest <b className="text-gray-800">{readings.at(-1).value}{unit}</b></span><span>Low <b className="text-gray-800">{Math.min(...readings.map((r) => r.value))}{unit}</b></span><span>High <b className="text-gray-800">{Math.max(...readings.map((r) => r.value))}{unit}</b></span><span>Range <b className="text-gray-800">{new Date(readings[0].timestamp).toLocaleTimeString()}–{new Date(readings.at(-1).timestamp).toLocaleTimeString()}</b></span></div></> : <p className="py-10 text-center text-sm text-gray-400">History will appear as devices report readings.</p>}
  </section>;
}

export default SensorHistory;
