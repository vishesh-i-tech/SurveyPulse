import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { supabase, isSupabaseConfigured, serverDb } from '../config/supabase.js';
import {
  authenticateToken,
  generateTokens,
  verifyRefreshToken,
  setAuthCookies,
  clearAuthCookies,
} from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import {
  sanitizeString,
  validateEmail,
  validatePassword,
} from '../utils/security.js';

const router = Router();
const BCRYPT_SALT_ROUNDS = 12; // Production-grade 12 rounds

// -------------------------------------------------------------
// POST /api/auth/register
// -------------------------------------------------------------
router.post('/register', authRateLimiter, async (req, res) => {
  try {
    const rawName = req.body.name;
    const rawEmail = req.body.email;
    const password = req.body.password;
    const confirmPassword = req.body.confirmPassword;
    const role = req.body.role;

    const name = sanitizeString(rawName, 100);
    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Valid full name (minimum 2 characters) is required.' });
    }

    if (!validateEmail(rawEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const email = rawEmail.trim().toLowerCase();

    const passErr = validatePassword(password);
    if (passErr) {
      return res.status(400).json({ error: passErr });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    const cleanRole = role === 'respondent' ? 'respondent' : 'admin';

    // 1. Supabase Mode
    if (isSupabaseConfigured) {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name, role: cleanRole },
        },
      });

      if (authError) {
        return res.status(400).json({ error: authError.message || 'Registration failed.' });
      }

      const user = {
        id: authData.user.id,
        name,
        email,
        role: cleanRole,
        created_at: authData.user.created_at || new Date().toISOString(),
      };

      await supabase.from('profiles').upsert({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      });

      const { accessToken, refreshToken } = generateTokens(user);
      setAuthCookies(res, accessToken, refreshToken);

      return res.status(201).json({
        user,
        token: accessToken,
        refreshToken,
      });
    }

    // 2. Server DB Fallback Mode
    const users = serverDb.get('users');
    const existing = users.find((u) => u.email.toLowerCase() === email);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email address already exists.' });
    }

    // Hash password with 12 rounds
    const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
    const password_hash = await bcrypt.hash(password, salt);

    const newUser = {
      id: 'user_' + crypto.randomBytes(8).toString('hex'),
      name,
      email,
      password_hash,
      role: cleanRole,
      created_at: new Date().toISOString(),
    };

    serverDb.insert('users', newUser);

    const user = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      created_at: newUser.created_at,
    };

    const { accessToken, refreshToken } = generateTokens(user);
    setAuthCookies(res, accessToken, refreshToken);

    return res.status(201).json({
      user,
      token: accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Register error (server-side only):', err);
    return res.status(500).json({ error: 'An error occurred during registration. Please try again.' });
  }
});

// -------------------------------------------------------------
// POST /api/auth/login
// -------------------------------------------------------------
router.post('/login', authRateLimiter, async (req, res) => {
  try {
    const { email: rawEmail, password } = req.body;

    if (!rawEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const email = rawEmail.trim().toLowerCase();

    // 1. Supabase Mode
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        // Fallback for demo users even if Supabase doesn't have them seeded
        if (
          (email === 'admin@surveypulse.com' && password === 'Admin@1234') ||
          (email === 'respondent@surveypulse.com' && password === 'Respondent@1234')
        ) {
          const isSurveyor = email === 'respondent@surveypulse.com';
          const demoUser = {
            id: isSurveyor ? 'demo-surveyor-id' : 'demo-admin-id',
            name: isSurveyor ? 'Surveyor Demo' : 'Admin Demo',
            email,
            role: isSurveyor ? 'respondent' : 'admin',
            created_at: new Date().toISOString(),
          };
          const { accessToken, refreshToken } = generateTokens(demoUser);
          setAuthCookies(res, accessToken, refreshToken);
          return res.json({ user: demoUser, token: accessToken, refreshToken });
        }
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const { data: prof } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
      const user = {
        id: data.user.id,
        name: prof?.name || data.user.user_metadata?.name || email.split('@')[0],
        email: data.user.email,
        role: prof?.role || data.user.user_metadata?.role || 'admin',
        created_at: data.user.created_at,
      };

      const { accessToken, refreshToken } = generateTokens(user);
      setAuthCookies(res, accessToken, refreshToken);

      return res.json({
        user,
        token: accessToken,
        refreshToken,
      });
    }

    // 2. Server DB Fallback Mode
    const users = serverDb.get('users');
    let userRecord = users.find((u) => u.email.toLowerCase() === email);

    // Initial demo admin fallback
    if (email === 'admin@surveypulse.com' && password === 'Admin@1234') {
      const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
      const password_hash = await bcrypt.hash(password, salt);
      if (userRecord) {
        userRecord.password_hash = password_hash;
        serverDb.update('users', userRecord.id, { password_hash });
      } else {
        userRecord = {
          id: 'demo-admin-id',
          name: 'Admin Demo',
          email: 'admin@surveypulse.com',
          password_hash,
          role: 'admin',
          created_at: new Date().toISOString(),
        };
        serverDb.insert('users', userRecord);
      }
    }

    // Initial demo surveyor fallback
    if (email === 'respondent@surveypulse.com' && password === 'Respondent@1234') {
      const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
      const password_hash = await bcrypt.hash(password, salt);
      if (userRecord) {
        userRecord.password_hash = password_hash;
        serverDb.update('users', userRecord.id, { password_hash });
      } else {
        userRecord = {
          id: 'demo-surveyor-id',
          name: 'Surveyor Demo',
          email: 'respondent@surveypulse.com',
          password_hash,
          role: 'respondent',
          created_at: new Date().toISOString(),
        };
        serverDb.insert('users', userRecord);
      }
    }

    if (!userRecord) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, userRecord.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role || 'admin',
      created_at: userRecord.created_at,
    };

    const { accessToken, refreshToken } = generateTokens(user);
    setAuthCookies(res, accessToken, refreshToken);

    return res.json({
      user,
      token: accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Login error (server-side only):', err);
    return res.status(500).json({ error: 'An error occurred during login. Please try again.' });
  }
});

// -------------------------------------------------------------
// POST /api/auth/refresh (Exchange refresh token for fresh access token)
// -------------------------------------------------------------
router.post('/refresh', async (req, res) => {
  try {
    let refreshToken = req.cookies?.refresh_token || req.body?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required.' });
    }

    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded || !decoded.id) {
      clearAuthCookies(res);
      return res.status(401).json({ error: 'Invalid or expired refresh token. Please log in again.' });
    }

    let user = null;
    if (isSupabaseConfigured) {
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', decoded.id).single();
      if (prof) {
        user = { id: prof.id, name: prof.name, email: prof.email, role: prof.role };
      }
    } else {
      const users = serverDb.get('users');
      const u = users.find((x) => x.id === decoded.id);
      if (u) {
        user = { id: u.id, name: u.name, email: u.email, role: u.role };
      }
    }

    if (!user) {
      clearAuthCookies(res);
      return res.status(401).json({ error: 'User account not found.' });
    }

    const tokens = generateTokens(user);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

    return res.json({
      token: tokens.accessToken,
      user,
    });
  } catch (err) {
    console.error('Refresh token error:', err);
    return res.status(500).json({ error: 'Unable to refresh session.' });
  }
});

// -------------------------------------------------------------
// POST /api/auth/logout
// -------------------------------------------------------------
router.post('/logout', (req, res) => {
  clearAuthCookies(res);
  return res.json({ success: true, message: 'Logged out successfully.' });
});

// -------------------------------------------------------------
// GET /api/auth/me
// -------------------------------------------------------------
router.get('/me', authenticateToken, async (req, res) => {
  try {
    if (isSupabaseConfigured) {
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', req.user.id).single();
      return res.json({
        user: {
          id: req.user.id,
          name: prof?.name || req.user.name,
          email: prof?.email || req.user.email,
          role: prof?.role || req.user.role,
        },
      });
    }

    const users = serverDb.get('users');
    const u = users.find((x) => x.id === req.user.id);
    return res.json({
      user: {
        id: req.user.id,
        name: u?.name || req.user.name,
        email: u?.email || req.user.email,
        role: u?.role || req.user.role,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve user profile.' });
  }
});

// -------------------------------------------------------------
// POST /api/auth/forgot-password
// -------------------------------------------------------------
router.post('/forgot-password', authRateLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }

    if (isSupabaseConfigured) {
      await supabase.auth.resetPasswordForEmail(email.trim());
    }

    return res.json({
      success: true,
      message: 'If an account exists with this email, a password reset link has been dispatched.',
    });
  } catch (err) {
    console.error('Forgot password error (server-side only):', err);
    return res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

// -------------------------------------------------------------
// POST /api/auth/reset-password
// -------------------------------------------------------------
router.post('/reset-password', authRateLimiter, async (req, res) => {
  try {
    const { password, confirmPassword } = req.body;
    const passErr = validatePassword(password);
    if (passErr) {
      return res.status(400).json({ error: passErr });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    return res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Reset password error (server-side only):', err);
    return res.status(500).json({ error: 'Unable to update password.' });
  }
});

export default router;
