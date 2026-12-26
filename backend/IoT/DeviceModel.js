const { Schema } = require('mongoose');
const iotConnection = require('./db');

const deviceSchema = new Schema({
  deviceId: { type: String, required: true, unique: true, trim: true, lowercase: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  roomId: { type: String, required: true, trim: true, maxlength: 30 },
  building: { type: String, default: 'Main Campus', trim: true, maxlength: 100 },
  sensors: [{ type: String, enum: ['temperature', 'gas', 'humidity', 'dustbin'] }],
  enabled: { type: Boolean, default: true },
  isSimulation: { type: Boolean, default: false },
  simulationPaused: { type: Boolean, default: false },
  apiKeyHash: { type: String, default: '' },
  lastSeen: { type: Date, default: null },
  thresholds: {
    temperature: { type: Number, default: 35 },
    gas: { type: Number, default: 3000 },
    humidity: { type: Number, default: 80 },
    dustbin: { type: Number, default: 85 },
  },
}, { timestamps: true });

module.exports = iotConnection.model('Device', deviceSchema);
