# Stellar Campus Platform

Stellar combines campus IoT monitoring, sensor alerts, complaints, and admin account approval. Its virtual ESP32 simulator lets the IoT flow run without physical boards. Real devices can use the same ingestion endpoint.

## Run locally

1. Install backend and frontend dependencies with `npm install` in each folder.
2. Copy `backend/.env.example` to `backend/.env` and set the MongoDB URIs, JWT secret, admin credentials, and local CORS origin. The IoT database must be reachable for device data and simulator readings.
3. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL=http://localhost:8080`.
4. Start the backend with `npm run dev` from `backend/`, and the UI with `npm run dev` from `frontend/`.
5. Log in as the seeded admin. Virtual devices `esp-1`, `esp-2`, and `esp-3` are created on the first simulator startup and report every five seconds.

## Deploy

- **Render backend:** create a Blueprint from this repository using `render.yaml`. Supply the three MongoDB URIs, JWT secret, admin email/password, and the production frontend URL for `CORS_ORIGINS` when Render requests them.
- **Vercel frontend:** import this repository, set the project root directory to `frontend`, and set `VITE_API_URL` to the Render service URL (for example, `https://stellar-campus-api.onrender.com`). Keep the Vercel URL in Render's `CORS_ORIGINS` value.
- After both services deploy, open the Vercel site and sign in with the admin credentials configured in Render.

Set `IOT_SIMULATOR_ENABLED=false` to stop generating virtual readings. `IOT_SIMULATOR_INTERVAL_MS` changes the simulator interval.

## IoT features

- The admin Devices page registers, enables, disables, and removes devices, assigns rooms and sensor types, and controls virtual device simulations.
- Virtual devices produce temperature, gas, humidity, and dustbin readings. Pause one to demonstrate offline status; use **Trigger demo alert** to cross a threshold.
- Use **Trigger anomaly** after a virtual device has built at least eight history samples to demonstrate an atypical reading against its rolling median/MAD baseline. It pauses that simulator so the result stays visible; resume it afterward.
- Sensor pages show current room readings, last update freshness, recent history, and CSV export.
- Alerts are generated from device thresholds, can be acknowledged, and can prefill a linked complaint with the room and alert details.
- A real ESP32 is registered in the Devices page. Copy the one-time API key from the registration response/UI and send readings to the ingestion endpoint:

```http
POST /api/data/ingest
Content-Type: application/json
X-Device-Key: <device-api-key>

{
  "deviceId": "esp-4",
  "readings": {
    "temperature": 24.8,
    "humidity": 61
  }
}
```

The device ID must be registered, enabled, and configured with the submitted sensor types. Room and building assignment stay server-managed. Readings are timestamped on arrival. Supported sensor types are `temperature`, `gas`, `humidity`, and `dustbin`.

## API overview

- `GET /api/data/overview` — authenticated device state and latest sensor values.
- `GET /api/data/readings?type=temperature&limit=100` — authenticated reading history.
- `GET /api/data/alerts` — authenticated alert list.
- `PATCH /api/data/alerts/:id/acknowledge` — acknowledge an alert.
- `POST /api/data/ingest` — ingest ESP32 readings with `X-Device-Key`.
- `GET/POST /api/data/devices`, `PATCH/DELETE /api/data/devices/:deviceId` — admin device management.

## Notes

The simulator is for development and demos. Its generated data is not a substitute for real sensor calibration or production alert tuning. The anomaly view is an experimental, explainable statistical detector over recent history, not a trained model validated against campus data. Threshold alerts and device freshness remain explicit rules.
