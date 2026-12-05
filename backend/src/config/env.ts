import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const rawJwtSecret = process.env.JWT_SECRET;
const fallbackDevSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  dbPath: process.env.DB_PATH || './data/one_bag_of_blood.db',
  jwtSecret:
    rawJwtSecret && rawJwtSecret !== 'change-me-in-local-env'
      ? rawJwtSecret
      : fallbackDevSecret,
  jwtExpiresHours: Number(process.env.JWT_EXPIRES_HOURS || 24),
  smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
  smsConfigured: Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  ),
};
