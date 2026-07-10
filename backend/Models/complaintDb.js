const mongoose = require('mongoose');

const COMPLAINT_MONGO_URI = process.env.COMPLAINT_MONGO_URI;

const complaintDb = mongoose.createConnection(COMPLAINT_MONGO_URI);

complaintDb.on('connected', () => console.log('Complaint DB connected'));
complaintDb.on('error', (err) => {
  console.error('❌ Complaint DB connection failed:', err.message);
  process.exit(1);
});

module.exports = complaintDb;
