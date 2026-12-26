import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { handleError } from '../../util';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';

function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem('token');
  const navigate = useNavigate();
  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/data/alerts`, { headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not load alerts.');
      setAlerts(result.alerts);
      const anomalyResponse = await fetch(`${API}/api/data/anomalies`, { headers: { Authorization: `Bearer ${token}` } });
      const anomalyResult = await anomalyResponse.json();
      if (anomalyResponse.ok && anomalyResult.success) setAnomalies(anomalyResult.anomalies);
    } catch (err) { handleError(err.message); }
    finally { setLoading(false); }
  }, [token]);
  useEffect(() => { load(); const timer = setInterval(load, 10000); return () => clearInterval(timer); }, [load]);

  const acknowledge = async (alert) => {
    try {
      const response = await fetch(`${API}/api/data/alerts/${alert._id}/acknowledge`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not acknowledge alert.');
      load();
    } catch (err) { handleError(err.message); }
  };

  return <div className="max-w-4xl mx-auto space-y-6">
    <header><h1 className="text-2xl font-bold text-gray-900">Sensor alerts</h1><p className="mt-1 text-sm text-gray-500">Threshold alerts from registered devices. New alerts are checked every ten seconds.</p></header>
    {anomalies.length > 0 && <section className="space-y-2"><h2 className="text-sm font-bold text-violet-700">Experimental ML outliers</h2><p className="text-xs text-gray-400">Rolling median and MAD comparison; review before acting.</p>{anomalies.map((item) => <article key={`${item.deviceId}-${item.sensorType}`} className="rounded-xl border border-violet-200 bg-violet-50/50 p-4"><p className="text-sm font-bold text-gray-800">Unusual {item.sensorType} · Room {item.roomId}</p><p className="mt-1 text-sm text-gray-600">Reading {item.value}; recent baseline {item.baseline}; deviation score {item.score}×.</p><p className="mt-1 text-xs text-gray-400">Device {item.deviceId} · {new Date(item.timestamp).toLocaleString()}</p></article>)}</section>}
    {loading ? <p className="py-10 text-center text-sm text-gray-400">Loading alerts…</p> : alerts.length === 0 ? <div className="rounded-2xl border border-gray-200 bg-white py-12 text-center"><p className="font-semibold text-gray-700">No alerts yet</p><p className="mt-1 text-sm text-gray-400">Alerts will appear when a reading crosses its configured threshold.</p></div> : <div className="space-y-3">{alerts.map((alert) => <article key={alert._id} className={`rounded-xl border p-4 ${alert.status === 'active' ? 'border-red-200 bg-red-50/50' : 'border-gray-200 bg-white'}`}><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><h2 className="text-sm font-bold text-gray-800">{alert.sensorType} · Room {alert.roomId}</h2><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${alert.status === 'active' ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-500'}`}>{alert.status}</span></div><p className="mt-1 text-sm text-gray-600">{alert.message} Reading: {alert.value}; threshold: {alert.threshold}.</p><p className="mt-1 text-xs text-gray-400">Device {alert.deviceId} · {new Date(alert.createdAt).toLocaleString()}</p></div><div className="flex gap-2">{alert.status === 'active' && <button onClick={() => acknowledge(alert)} className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-semibold text-white">Acknowledge</button>}<button onClick={() => navigate(`/dashboard/complaints?roomNumber=${encodeURIComponent(alert.roomId)}&subject=${encodeURIComponent(`Sensor alert: ${alert.sensorType}`)}&alertId=${encodeURIComponent(alert._id)}&description=${encodeURIComponent(`${alert.message} Reading ${alert.value}, threshold ${alert.threshold}. Device ${alert.deviceId}. Alert ${alert._id}.`)}`)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600">Create complaint</button></div></div></article>)}</div>}
  </div>;
}

export default Alerts;
