const express = require('express');
const router = express.Router();
const { ensureAuthenticated, authorizeRoles } = require('../Middlewares/Auth');
const controller = require('./SensorController');

// ESP32-compatible ingestion uses a per-device key, not a campus user JWT.
router.post('/ingest', controller.ingestReadings);

router.use(ensureAuthenticated);
router.get('/overview', controller.getOverview);
router.get('/devices', authorizeRoles('admin'), controller.listDevices);
router.post('/devices', authorizeRoles('admin'), controller.createDevice);
router.patch('/devices/:deviceId', authorizeRoles('admin'), controller.updateDevice);
router.post('/devices/:deviceId/demo-alert', authorizeRoles('admin'), controller.triggerDemoAlert);
router.post('/devices/:deviceId/demo-anomaly', authorizeRoles('admin'), controller.triggerDemoAnomaly);
router.delete('/devices/:deviceId', authorizeRoles('admin'), controller.deleteDevice);
router.get('/readings', controller.getReadings);
router.get('/anomalies', controller.getAnomalies);
router.get('/alerts', controller.listAlerts);
router.patch('/alerts/:id/acknowledge', controller.acknowledgeAlert);

module.exports = router;
