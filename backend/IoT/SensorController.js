const crypto = require('crypto');
const Device = require('./DeviceModel');
const SensorData = require('./SensorModel');
const Alert = require('./AlertModel');

const SENSOR_TYPES = ['temperature', 'gas', 'humidity', 'dustbin'];
const isAdmin = (req) => req.user?.role === 'admin';
const hashKey = (key) => crypto.createHash('sha256').update(key).digest('hex');

async function saveReadings(device, readings) {
  const entries = Object.entries(readings || {});
  if (!entries.length || entries.some(([type, value]) => !SENSOR_TYPES.includes(type) || !Number.isFinite(Number(value)))) {
    const error = new Error('Readings must contain valid sensor names and numeric values.');
    error.status = 400;
    throw error;
  }

  const now = new Date();
  await SensorData.insertMany(entries.map(([type, value]) => ({
    deviceId: device.deviceId,
    roomId: device.roomId,
    type,
    value: Number(value),
    timestamp: now,
  })));
  device.lastSeen = now;
  await device.save();

  for (const [type, value] of entries) {
    const threshold = device.thresholds?.[type];
    const breached = type === 'gas' ? Number(value) > threshold : Number(value) >= threshold;
    if (Number.isFinite(threshold) && breached) {
      const recent = await Alert.findOne({ deviceId: device.deviceId, sensorType: type, status: 'active' });
      if (!recent) {
        await Alert.create({
          deviceId: device.deviceId,
          roomId: device.roomId,
          sensorType: type,
          value: Number(value),
          threshold,
          message: `${type} crossed the configured threshold in Room ${device.roomId}.`,
        });
      }
    } else if (Number.isFinite(threshold)) {
      await Alert.updateMany({ deviceId: device.deviceId, sensorType: type, status: 'active' }, { status: 'resolved' });
    }
  }
  return now;
}

const getOverview = async (req, res) => {
  try {
    const devices = await Device.find({ enabled: true }).sort({ roomId: 1, deviceId: 1 }).lean();
    const latest = await SensorData.aggregate([
      { $sort: { timestamp: -1 } },
      { $group: { _id: { deviceId: '$deviceId', type: '$type' }, deviceId: { $first: '$deviceId' }, roomId: { $first: '$roomId' }, type: { $first: '$type' }, value: { $first: '$value' }, timestamp: { $first: '$timestamp' } } },
    ]);
    const readingsByDevice = {};
    for (const reading of latest) {
      readingsByDevice[reading.deviceId] ||= {};
      readingsByDevice[reading.deviceId][reading.type] = { value: reading.value, timestamp: reading.timestamp };
    }
    const now = Date.now();
    res.json({ success: true, devices: devices.map(({ apiKeyHash, ...device }) => ({
      ...device,
      online: !!device.lastSeen && now - new Date(device.lastSeen).getTime() < 60_000,
      readings: readingsByDevice[device.deviceId] || {},
    })) });
  } catch (err) {
    console.error('IoT overview failed:', err);
    res.status(500).json({ success: false, message: 'Could not load device overview.' });
  }
};

const listDevices = async (_req, res) => {
  try { res.json({ success: true, devices: await Device.find().select('-apiKeyHash').sort({ roomId: 1, deviceId: 1 }).lean() }); }
  catch (err) { res.status(500).json({ success: false, message: 'Could not load devices.' }); }
};

const createDevice = async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required.' });
  const { deviceId, name, roomId, building, sensors, thresholds, isSimulation = false } = req.body;
  if (!deviceId || !name || !roomId || !Array.isArray(sensors) || !sensors.length || sensors.some((s) => !SENSOR_TYPES.includes(s))) {
    return res.status(400).json({ success: false, message: 'Provide a device ID, name, room, and valid sensor list.' });
  }
  try {
    const apiKey = crypto.randomBytes(24).toString('hex');
    const device = await Device.create({ deviceId, name, roomId, building, sensors, thresholds, isSimulation, apiKeyHash: hashKey(apiKey) });
    const safeDevice = device.toObject();
    delete safeDevice.apiKeyHash;
    res.status(201).json({ success: true, device: safeDevice, apiKey: isSimulation ? undefined : apiKey, message: isSimulation ? 'Virtual device registered.' : 'Device registered. Copy its API key now; it will not be shown again.' });
  } catch (err) {
    res.status(err.code === 11000 ? 409 : 500).json({ success: false, message: err.code === 11000 ? 'That device ID is already registered.' : 'Could not register device.' });
  }
};

const updateDevice = async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required.' });
  const allowed = ['name', 'roomId', 'building', 'sensors', 'enabled', 'simulationPaused', 'thresholds'];
  const update = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
  if (update.sensors && (!Array.isArray(update.sensors) || update.sensors.some((s) => !SENSOR_TYPES.includes(s)))) {
    return res.status(400).json({ success: false, message: 'Invalid sensor list.' });
  }
  try {
    const device = await Device.findOneAndUpdate({ deviceId: req.params.deviceId }, update, { new: true, runValidators: true });
    if (!device) return res.status(404).json({ success: false, message: 'Device not found.' });
    const safeDevice = device.toObject();
    delete safeDevice.apiKeyHash;
    res.json({ success: true, device: safeDevice });
  } catch (err) { res.status(400).json({ success: false, message: 'Could not update device.' }); }
};

const deleteDevice = async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required.' });
  try {
    const device = await Device.findOneAndDelete({ deviceId: req.params.deviceId });
    if (!device) return res.status(404).json({ success: false, message: 'Device not found.' });
    res.json({ success: true, message: 'Device removed.' });
  } catch (err) { res.status(500).json({ success: false, message: 'Could not remove device.' }); }
};

const triggerDemoAlert = async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required.' });
  try {
    const device = await Device.findOne({ deviceId: req.params.deviceId, isSimulation: true, enabled: true });
    if (!device) return res.status(404).json({ success: false, message: 'Enabled virtual device not found.' });
    const type = device.sensors[0];
    const threshold = device.thresholds?.[type] ?? 0;
    const value = type === 'gas' ? threshold + 250 : threshold + 5;
    await saveReadings(device, { [type]: value });
    res.status(202).json({ success: true, message: `Demo ${type} alert triggered for ${device.deviceId}.` });
  } catch (err) { res.status(500).json({ success: false, message: 'Could not trigger demo alert.' }); }
};

const ingestReadings = async (req, res) => {
  try {
    const deviceId = String(req.body.deviceId || '').toLowerCase();
    const device = await Device.findOne({ deviceId, enabled: true });
    const key = req.get('x-device-key');
    if (!device || !key || !device.apiKeyHash || hashKey(key) !== device.apiKeyHash) {
      return res.status(401).json({ success: false, message: 'Unknown device or invalid device key.' });
    }
    const readings = req.body.readings;
    if (Object.keys(readings || {}).some((type) => !device.sensors.includes(type))) {
      return res.status(400).json({ success: false, message: 'Payload includes a sensor not registered to this device.' });
    }
    const timestamp = await saveReadings(device, readings);
    res.status(202).json({ success: true, deviceId, roomId: device.roomId, timestamp });
  } catch (err) { res.status(err.status || 500).json({ success: false, message: err.status ? err.message : 'Could not save device readings.' }); }
};

const getReadings = async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 1000);
  const query = {};
  for (const key of ['deviceId', 'roomId', 'type']) if (req.query[key]) query[key] = req.query[key];
  if (query.type && !SENSOR_TYPES.includes(query.type)) return res.status(400).json({ success: false, message: 'Invalid sensor type.' });
  try {
    const readings = await SensorData.find(query).sort({ timestamp: -1 }).limit(limit).lean();
    res.json({ success: true, readings: readings.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: 'Could not load sensor history.' }); }
};

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

// Lightweight robust outlier scoring over each device's recent sensor baseline.
// This is an experimental unsupervised detector; it does not replace calibrated alerts.
const getAnomalies = async (_req, res) => {
  try {
    const devices = await Device.find({ enabled: true }).lean();
    const anomalies = [];
    for (const device of devices) {
      for (const type of device.sensors) {
        const history = await SensorData.find({ deviceId: device.deviceId, type }).sort({ timestamp: -1 }).limit(30).lean();
        if (history.length < 8) continue;
        const values = history.map((row) => row.value);
        const latest = values[0];
        const baseline = values.slice(1);
        const center = median(baseline);
        const mad = median(baseline.map((value) => Math.abs(value - center)));
        const tolerance = Math.max(3 * 1.4826 * mad, Math.abs(center) * 0.12, 0.5);
        const deviation = Math.abs(latest - center);
        if (deviation > tolerance) anomalies.push({ deviceId: device.deviceId, roomId: device.roomId, sensorType: type, value: latest, baseline: Number(center.toFixed(2)), deviation: Number(deviation.toFixed(2)), score: Number((deviation / tolerance).toFixed(2)), timestamp: history[0].timestamp });
      }
    }
    res.json({ success: true, method: 'rolling-median-mad', minimumSamples: 8, anomalies });
  } catch (err) { res.status(500).json({ success: false, message: 'Could not analyze sensor history.' }); }
};

const triggerDemoAnomaly = async (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required.' });
  try {
    const device = await Device.findOne({ deviceId: req.params.deviceId, isSimulation: true, enabled: true });
    if (!device) return res.status(404).json({ success: false, message: 'Enabled virtual device not found.' });
    const type = ['gas', 'humidity', 'dustbin', 'temperature'].find((sensor) => device.sensors.includes(sensor));
    const value = { gas: 1050, humidity: 70, dustbin: 60, temperature: 31 }[type];
    await saveReadings(device, { [type]: value });
    device.simulationPaused = true;
    await device.save();
    res.status(202).json({ success: true, message: `Atypical ${type} reading sent for ${device.deviceId}.` });
  } catch (err) { res.status(500).json({ success: false, message: 'Could not trigger demo anomaly.' }); }
};

const listAlerts = async (_req, res) => {
  try { res.json({ success: true, alerts: await Alert.find().sort({ createdAt: -1 }).limit(200).lean() }); }
  catch (err) { res.status(500).json({ success: false, message: 'Could not load alerts.' }); }
};

const acknowledgeAlert = async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(req.params.id, { status: 'acknowledged', acknowledgedBy: req.user.name || req.user.email, acknowledgedAt: new Date() }, { new: true });
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found.' });
    res.json({ success: true, alert });
  } catch (err) { res.status(500).json({ success: false, message: 'Could not acknowledge alert.' }); }
};

async function seedVirtualDevices() {
  if (process.env.IOT_SIMULATOR_ENABLED === 'false') return;
  const count = await Device.countDocuments({ isSimulation: true });
  if (count) return;
  await Device.insertMany([
    { deviceId: 'esp-1', name: 'Virtual ESP32 · Science Wing', roomId: '204', building: 'Science Wing', sensors: ['temperature', 'humidity', 'gas'], isSimulation: true },
    { deviceId: 'esp-2', name: 'Virtual ESP32 · Residence Hall', roomId: 'B12', building: 'Residence Hall', sensors: ['temperature', 'humidity', 'dustbin'], isSimulation: true },
    { deviceId: 'esp-3', name: 'Virtual ESP32 · Workshop', roomId: 'W03', building: 'Workshop', sensors: ['temperature', 'gas', 'dustbin'], isSimulation: true },
  ]);
}

let simulatorTimer;
function startSimulator() {
  if (process.env.IOT_SIMULATOR_ENABLED === 'false' || simulatorTimer) return;
  seedVirtualDevices().then(() => {
    simulatorTimer = setInterval(async () => {
      try {
        const devices = await Device.find({ enabled: true, isSimulation: true, simulationPaused: false });
        for (const device of devices) {
          const readings = {};
          for (const type of device.sensors) {
            const noise = (Math.random() - 0.5) * (type === 'gas' ? 140 : 3);
            const base = { temperature: 23, humidity: 48, gas: 430, dustbin: 32 }[type];
            readings[type] = Math.max(0, Number((base + noise).toFixed(1)));
          }
          await saveReadings(device, readings);
        }
      } catch (err) { console.error('IoT simulator tick failed:', err.message); }
    }, Number(process.env.IOT_SIMULATOR_INTERVAL_MS) || 5000);
  }).catch((err) => console.error('Could not seed virtual devices:', err.message));
}

module.exports = { getOverview, listDevices, createDevice, updateDevice, deleteDevice, triggerDemoAlert, triggerDemoAnomaly, ingestReadings, getReadings, getAnomalies, listAlerts, acknowledgeAlert, startSimulator };
