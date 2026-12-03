import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral in-memory fallback when JWT_SECRET is not injected via environment variables
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : EPHEMERAL_JWT_SECRET,
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen',
  sqliteDbPath: process.env.SQLITE_DB_PATH?.trim() || path.resolve(process.cwd(), 'data', 'vidya.db'),
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  uploadDir: path.resolve(process.cwd(), 'uploads'),
  judge0ApiUrl: process.env.JUDGE0_API_URL?.trim() || '',
  judge0ApiKey: process.env.JUDGE0_API_KEY?.trim() || '',
  teacherVerificationCode: process.env.TEACHER_VERIFICATION_CODE?.trim() || '',
  appUrl: process.env.APP_URL?.trim() || 'http://localhost:3000',
};
