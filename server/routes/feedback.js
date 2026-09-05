import { Router } from 'express';
import { supabase, isSupabaseConfigured, serverDb } from '../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';
import { sanitizeString, validateEnum } from '../utils/security.js';

const router = Router();
router.use(authenticateToken);

const ALLOWED_FEEDBACK_TYPES = ['Suggestion', 'Bug Report', 'General Feedback', 'Feature'];

// GET /api/feedback
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    }

    const all = serverDb.get('feedback');
    const userFeedback = all.filter((f) => f.owner_id === userId);
    return res.json(userFeedback);
  } catch (err) {
    console.error('Error fetching feedback (server-side only):', err);
    return res.status(500).json({ error: 'Failed to fetch feedback.' });
  }
});

// GET /api/feedback/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .eq('id', id)
        .eq('owner_id', userId)
        .single();
      if (error || !data) return res.status(404).json({ error: 'Feedback not found.' });
      return res.json(data);
    }

    const all = serverDb.get('feedback');
    const f = all.find((item) => item.id === id);
    if (!f) return res.status(404).json({ error: 'Feedback not found.' });
    if (f.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });
    return res.json(f);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch feedback details.' });
  }
});

// POST /api/feedback
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const { type, message, rating, comments, assignment_id } = req.body;

    const cleanMsg = sanitizeString(message, 2000);
    if (!cleanMsg || cleanMsg.length < 3) {
      return res.status(400).json({ error: 'Feedback message (minimum 3 characters) is required.' });
    }

    const cleanType = type || 'Suggestion';
    const typeErr = validateEnum(cleanType, ALLOWED_FEEDBACK_TYPES, 'feedback type');
    if (typeErr) return res.status(400).json({ error: typeErr });

    const row = {
      owner_id: userId,
      type: cleanType,
      message: cleanMsg,
      rating: rating ? Math.min(5, Math.max(1, Number(rating) || 5)) : null,
      comments: sanitizeString(comments, 1000) || null,
      assignment_id: assignment_id || null,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('feedback').insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    row.id = 'feed_' + Math.random().toString(36).substring(2, 11);
    row.created_at = new Date().toISOString();
    serverDb.insert('feedback', row);
    return res.status(201).json(row);
  } catch (err) {
    console.error('Error recording feedback (server-side only):', err);
    return res.status(500).json({ error: 'Failed to record feedback.' });
  }
});

// PUT /api/feedback/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { type, message, rating, comments } = req.body;

    const updates = {};
    if (type !== undefined) {
      const typeErr = validateEnum(type, ALLOWED_FEEDBACK_TYPES, 'feedback type');
      if (typeErr) return res.status(400).json({ error: typeErr });
      updates.type = type;
    }
    if (message !== undefined) {
      const cleanMsg = sanitizeString(message, 2000);
      if (!cleanMsg) return res.status(400).json({ error: 'Feedback message is required.' });
      updates.message = cleanMsg;
    }
    if (rating !== undefined) updates.rating = rating ? Math.min(5, Math.max(1, Number(rating) || 5)) : null;
    if (comments !== undefined) updates.comments = sanitizeString(comments, 1000) || null;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('feedback')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', userId)
        .select()
        .single();
      if (error) throw error;
      return res.json(data);
    }

    const all = serverDb.get('feedback');
    const existing = all.find((f) => f.id === id);
    if (!existing) return res.status(404).json({ error: 'Feedback not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    const updated = serverDb.update('feedback', id, updates);
    return res.json(updated);
  } catch (err) {
    console.error('Error updating feedback (server-side only):', err);
    return res.status(500).json({ error: 'Failed to update feedback.' });
  }
});

// DELETE /api/feedback/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('feedback').delete().eq('id', id).eq('owner_id', userId);
      if (error) throw error;
      return res.json({ success: true, message: 'Feedback deleted.' });
    }

    const all = serverDb.get('feedback');
    const existing = all.find((f) => f.id === id);
    if (!existing) return res.status(404).json({ error: 'Feedback not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    serverDb.delete('feedback', id);
    return res.json({ success: true, message: 'Feedback deleted.' });
  } catch (err) {
    console.error('Error deleting feedback (server-side only):', err);
    return res.status(500).json({ error: 'Failed to delete feedback.' });
  }
});

export default router;
