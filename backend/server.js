require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

/* ---------- core middleware ---------- */

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

// Allow the deployed Netlify site plus any local dev server listed in CLIENT_ORIGIN.
const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // No origin = curl/Postman/same-origin. Empty allow-list = allow all (dev default).
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS: origin ${origin} is not allowed`));
    },
    credentials: false,
  })
);

// One-line request log — handy while testing in Postman.
app.use((req, _res, next) => {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  }
  next();
});

/* ---------- routes ---------- */

app.get('/', (_req, res) => {
  res.json({
    success: true,
    name: 'TaskFlow API',
    version: '1.0.0',
    docs: ['/api/health', '/api/auth/signup', '/api/auth/login', '/api/auth/me', '/api/tasks'],
  });
});

app.get('/api/health', (_req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({
    success: true,
    status: 'ok',
    database: states[mongoose.connection.readyState] || 'unknown',
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

/* ---------- error handling (must come last) ---------- */

app.use(notFound);
app.use(errorHandler);

/* ---------- boot ---------- */

async function start() {
  try {
    await connectDB();
    const server = app.listen(PORT, () =>
      console.log(`[server] TaskFlow API listening on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`)
    );

    // Render sends SIGTERM on redeploy — close cleanly so no request is cut off.
    const shutdown = (signal) => {
      console.log(`\n[server] ${signal} received, shutting down`);
      server.close(() => mongoose.connection.close(false).then(() => process.exit(0)));
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[server] Failed to start:', err.message);
    process.exit(1);
  }
}

// Only auto-start when run directly, so tests can import the app.
if (require.main === module) start();

module.exports = app;
