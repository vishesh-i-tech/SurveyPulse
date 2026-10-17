import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import companiesRoutes from './routes/companies.js';
import consignmentsRoutes from './routes/consignments.js';
import surveyorsRoutes from './routes/surveyors.js';
import assignmentsRoutes from './routes/assignments.js';
import paymentsRoutes from './routes/payments.js';
import visitsRoutes from './routes/visits.js';
import feedbackRoutes from './routes/feedback.js';
import { isSupabaseConfigured } from './config/supabase.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Trust reverse proxy (e.g. Nginx, Cloudflare, Vercel, Render)
app.set('trust proxy', 1);

// Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Production HTTPS Redirection
if (IS_PROD) {
  app.use((req, res, next) => {
    if (req.headers['x-forwarded-proto'] !== 'https' && !req.secure) {
      return res.redirect(301, `https://${req.headers.host}${req.url}`);
    }
    next();
  });
}

// Security & Parsing Middleware
app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Request logging (sanitized, no passwords or tokens)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    environment: IS_PROD ? 'production' : 'development',
    database: isSupabaseConfigured ? 'supabase_cloud' : 'server_storage_fallback',
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/consignments', consignmentsRoutes);
app.use('/api/surveyors', surveyorsRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/visits', visitsRoutes);
app.use('/api/feedback', feedbackRoutes);

// 404 Handler for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `API route ${req.method} ${req.originalUrl} not found.` });
});

// Global Secure Error Handler (Never leak stack traces, database details, or file paths)
app.use((err, req, res, next) => {
  // Detailed log server-side only
  console.error('Unhandled server error:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    user: req.user?.id,
  });

  const statusCode = err.status || 500;
  const clientMessage = statusCode === 500
    ? 'An internal error occurred. Please try again later.'
    : err.message;

  res.status(statusCode).json({
    error: clientMessage,
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 SurveyPulse Hardened Backend running on http://localhost:${PORT}`);
    console.log(`📡 Database mode: ${isSupabaseConfigured ? 'Supabase Live PostgreSQL' : 'Server Fallback Storage'}`);
  });
}

export default app;
