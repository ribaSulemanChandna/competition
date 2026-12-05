import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { getDb } from './db/database.js';
import { seedDemoAccounts, seedKarachiHospitals } from './db/seed.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import donorRoutes from './routes/donor.routes.js';
import eventsRoutes from './routes/events.routes.js';
import hospitalRoutes from './routes/hospital.routes.js';
import mapRoutes from './routes/map.routes.js';
import matchingRoutes from './routes/matching.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import protectedRoutes from './routes/protected.routes.js';
import reportRoutes from './routes/report.routes.js';
import requestRoutes from './routes/request.routes.js';
import verificationRoutes from './routes/verification.routes.js';

const app = express();

// Initialize SQLite database, schema, demo accounts, and Karachi hospital directory
const db = getDb();
seedDemoAccounts(db);
seedKarachiHospitals(db);

app.use(helmet());
app.use(
  cors({
    origin: env.frontendOrigin,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const dbCheck = db.prepare('SELECT 1 AS ok').get() as { ok: number };
  res.json({
    ok: true,
    service: 'one-bag-of-blood-api',
    city: 'Karachi, Pakistan',
    database: dbCheck.ok === 1 ? 'connected' : 'error',
    stage: 10,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/stats', (_req, res) => {
  const row = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'DONOR' AND is_active = 1) AS registeredDonors,
        (SELECT COUNT(*) FROM donor_profiles dp JOIN users u ON u.id = dp.user_id WHERE u.is_active = 1 AND dp.availability_status = 'AVAILABLE') AS availableDonors,
        (SELECT COUNT(*) FROM hospitals) AS hospitalsListed,
        (SELECT COUNT(*) FROM blood_requests) AS emergencyRequests`
    )
    .get() as Record<string, number>;

  res.json({ ok: true, stats: row });
});

app.use('/api/auth', authRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/matching', matchingRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/map', mapRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/verification', verificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/protected', protectedRoutes);

app.use((_req, res) => {
  res.status(404).json({ ok: false, error: 'Route not found' });
});

app.listen(env.port, () => {
  console.log(`[API] One Bag of Blood backend running on http://localhost:${env.port}`);
});
