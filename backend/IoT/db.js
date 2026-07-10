const mongoose = require('mongoose');

const iotConnection = mongoose.createConnection(process.env.MONGO_IOT_URI);

iotConnection.on('connected', () => console.log('✅ IoT Sensor DB Connected'));
iotConnection.on('error', (err) => {
  console.error('❌ IoT Sensor DB connection failed:', err.message);
  process.exit(1);
});

module.exports = iotConnection;
