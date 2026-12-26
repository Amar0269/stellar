const { Schema } = require('mongoose');
const iotConnection = require('./db');

const alertSchema = new Schema({
  deviceId: { type: String, required: true, index: true },
  roomId: { type: String, required: true },
  sensorType: { type: String, required: true },
  value: { type: Number, required: true },
  threshold: { type: Number, required: true },
  message: { type: String, required: true },
  status: { type: String, enum: ['active', 'acknowledged', 'resolved'], default: 'active' },
  acknowledgedBy: { type: String, default: '' },
  acknowledgedAt: { type: Date, default: null },
}, { timestamps: true });

alertSchema.index({ status: 1, createdAt: -1 });
module.exports = iotConnection.model('Alert', alertSchema);
