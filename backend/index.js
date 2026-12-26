require('dotenv').config(); // ✅ Must be first — loads env vars before any module reads them
require('./config/validateEnv'); // ✅ Crash immediately if required env vars are missing

const { startCleanupWorkers } = require('./Controllers/ComplaintController');
const iotConnection = require('./IoT/db');
const { startSimulator } = require('./IoT/SensorController');

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 8080;

// ── Security headers ────────────────────────────────────────────────────────
app.use(helmet());

// ── CORS — restrict to allowed origins ──────────────────────────────────────
const allowedOrigins = process.env.CORS_ORIGINS
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, server-to-server)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
}));

// ── Rate limiting ───────────────────────────────────────────────────────────
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,                 // 200 requests per window per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many requests, please try again later.', success: false },
});
app.use(globalLimiter);

// Stricter limiter for auth endpoints (prevent brute-force)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,                  // 20 login/signup attempts per 15 min
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many auth attempts, please try again later.', success: false },
});

// ── Body parser ─────────────────────────────────────────────────────────────
app.use(bodyParser.json({ limit: '1mb' }));

// ── Health check ────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// ── DB connections ──────────────────────────────────────────────────────────
require('./Models/db');            // auth-db (users)
require('./Models/complaintDb');   // complaint DB

// ── Routes ──────────────────────────────────────────────────────────────────
const AuthRouter      = require('./Routes/AuthRouter');
const ProductRouter   = require('./Routes/ProductRouter');
const SensorRouter    = require('./IoT/SensorRouter');
const AdminRouter     = require('./Routes/AdminRouter');
const ComplaintRouter = require('./Routes/ComplaintRouter');

app.use('/auth',       authLimiter, AuthRouter);  // auth routes get stricter rate limit
app.use('/products',   ProductRouter);
app.use('/api',        ProductRouter);        // existing RBAC example routes
app.use('/api/data',   SensorRouter);
app.use('/api/admin',  AdminRouter);          // admin panel routes
app.use('/api',        ComplaintRouter);      // complaint CRUD

// ── Seed default admin after auth-db connects ───────────────────────────────
const mongoose = require('mongoose');
const { seedAdmin } = require('./Controllers/AdminController');
mongoose.connection.once('open', () => {
    seedAdmin();
    startCleanupWorkers(); // ← complaint timing cleanup (reject window + auto-delete)
});

iotConnection.once('connected', startSimulator);

app.listen(PORT, () => {
    console.log(`Server is running on ${PORT}`);
});
