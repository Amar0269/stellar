import React, { useCallback, useEffect, useState } from 'react';
import { handleError, handleSuccess } from '../../util';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';
const TYPES = ['temperature', 'gas', 'humidity', 'dustbin'];

function Devices() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSimulation, setIsSimulation] = useState(true);
  const [createdKey, setCreatedKey] = useState('');
  const [form, setForm] = useState({ deviceId: '', name: '', roomId: '', building: '', sensors: ['temperature', 'humidity'], thresholds: { temperature: 35, gas: 3000, humidity: 80, dustbin: 85 } });
  const token = localStorage.getItem('token');

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/data/devices`, { headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not load devices.');
      setDevices(result.devices);
    } catch (err) { handleError(err.message); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const submit = async (event) => {
    event.preventDefault();
    try {
      const response = await fetch(`${API}/api/data/devices`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ ...form, isSimulation }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not register device.');
      handleSuccess(result.message);
      setCreatedKey(result.apiKey || '');
      setForm({ deviceId: '', name: '', roomId: '', building: '', sensors: ['temperature', 'humidity'], thresholds: { temperature: 35, gas: 3000, humidity: 80, dustbin: 85 } });
      load();
    } catch (err) { handleError(err.message); }
  };

  const toggle = async (device) => {
    try {
      const response = await fetch(`${API}/api/data/devices/${encodeURIComponent(device.deviceId)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ enabled: !device.enabled }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not update device.');
      load();
    } catch (err) { handleError(err.message); }
  };

  const pause = async (device) => {
    try {
      const response = await fetch(`${API}/api/data/devices/${encodeURIComponent(device.deviceId)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ simulationPaused: !device.simulationPaused }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not change simulation state.');
      load();
    } catch (err) { handleError(err.message); }
  };

  const triggerAlert = async (device) => {
    try {
      const response = await fetch(`${API}/api/data/devices/${encodeURIComponent(device.deviceId)}/demo-alert`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not trigger demo alert.');
      handleSuccess(result.message);
      load();
    } catch (err) { handleError(err.message); }
  };

  const triggerAnomaly = async (device) => {
    try {
      const response = await fetch(`${API}/api/data/devices/${encodeURIComponent(device.deviceId)}/demo-anomaly`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not trigger demo anomaly.');
      handleSuccess(`${result.message} Simulation paused to keep it visible.`);
      load();
    } catch (err) { handleError(err.message); }
  };

  const remove = async (device) => {
    try {
      const response = await fetch(`${API}/api/data/devices/${encodeURIComponent(device.deviceId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not remove device.');
      load();
    } catch (err) { handleError(err.message); }
  };

  const toggleSensor = (sensor) => setForm((current) => ({ ...current, sensors: current.sensors.includes(sensor) ? current.sensors.filter((item) => item !== sensor) : [...current.sensors, sensor] }));

  return <div className="max-w-4xl mx-auto space-y-8">
    <header><h1 className="text-2xl font-bold text-gray-900">Device registry</h1><p className="mt-1 text-sm text-gray-500">Virtual devices update every five seconds. Registered ESP32s use the same readings API.</p></header>
    {createdKey && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-bold text-amber-800">Copy this device key now</p><p className="mt-1 break-all font-mono text-xs text-amber-900">{createdKey}</p><button onClick={() => navigator.clipboard?.writeText(createdKey)} className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white">Copy key</button></div>}
    <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-5 sm:grid-cols-2">
      <h2 className="sm:col-span-2 text-sm font-bold text-gray-700">Register a device</h2>
      <label className="text-xs font-semibold text-gray-500 sm:col-span-2">Device kind<select value={isSimulation ? 'virtual' : 'physical'} onChange={(e) => setIsSimulation(e.target.value === 'virtual')} className="mt-1 block w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-normal text-gray-800 sm:max-w-xs"><option value="virtual">Virtual ESP32</option><option value="physical">Physical ESP32</option></select></label>
      {[['deviceId', 'Device ID (e.g. esp-4)'], ['name', 'Display name'], ['roomId', 'Room'], ['building', 'Building']].map(([key, label]) => <label key={key} className="text-xs font-semibold text-gray-500">{label}<input required={key !== 'building'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal text-gray-800 outline-none focus:border-orange-400" /></label>)}
      <div className="sm:col-span-2"><p className="mb-2 text-xs font-semibold text-gray-500">Sensors</p><div className="flex flex-wrap gap-2">{TYPES.map((sensor) => <button type="button" key={sensor} onClick={() => toggleSensor(sensor)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${form.sensors.includes(sensor) ? 'border-orange-300 bg-orange-50 text-orange-700' : 'border-gray-200 text-gray-500'}`}>{sensor}</button>)}</div></div>
      <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">{TYPES.map((sensor) => <label key={sensor} className="text-xs font-semibold capitalize text-gray-500">{sensor} alert threshold<input type="number" value={form.thresholds[sensor]} onChange={(e) => setForm({ ...form, thresholds: { ...form.thresholds, [sensor]: Number(e.target.value) } })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-normal text-gray-800" /></label>)}</div>
      <button disabled={!form.sensors.length} className="sm:col-span-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-40">Register {isSimulation ? 'virtual device' : 'ESP32'}</button>
    </form>
    <section className="space-y-3"><div className="flex justify-between"><h2 className="text-sm font-bold uppercase tracking-wide text-gray-600">Registered devices</h2><button onClick={load} className="text-xs font-semibold text-orange-600">Refresh</button></div>
      {loading ? <p className="py-8 text-center text-sm text-gray-400">Loading devices…</p> : devices.length === 0 ? <p className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-400">No registered devices.</p> : devices.map((device) => <article key={device.deviceId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4"><div><div className="flex items-center gap-2"><strong className="text-sm text-gray-800">{device.name}</strong><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${device.isSimulation ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'}`}>{device.isSimulation ? 'SIMULATED' : 'ESP32'}</span></div><p className="mt-1 text-xs text-gray-500">{device.deviceId} · {device.building || 'Campus'} · Room {device.roomId} · {device.sensors.join(', ')}</p></div><div className="flex flex-wrap gap-2"><button onClick={() => toggle(device)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600">{device.enabled ? 'Disable' : 'Enable'}</button>{device.isSimulation && <><button onClick={() => pause(device)} className="rounded-lg border border-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-600">{device.simulationPaused ? 'Resume' : 'Pause'}</button><button onClick={() => triggerAlert(device)} disabled={!device.enabled} className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-semibold text-red-500 disabled:opacity-40">Trigger demo alert</button><button onClick={() => triggerAnomaly(device)} disabled={!device.enabled || device.simulationPaused} className="rounded-lg border border-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-600 disabled:opacity-40">Trigger anomaly</button></>}<button onClick={() => remove(device)} className="rounded-lg border border-red-100 px-3 py-1.5 text-xs font-semibold text-red-500">Remove</button></div></article>)}
    </section>
  </div>;
}

export default Devices;
