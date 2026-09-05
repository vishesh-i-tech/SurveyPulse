import { Router } from 'express';
import { supabase, isSupabaseConfigured, serverDb } from '../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';
import { sanitizeString, validateIsoDate } from '../utils/security.js';

const router = Router();
router.use(authenticateToken);

async function verifyAssignmentOwnership(assignmentId, userId) {
  if (!assignmentId) return false;
  if (isSupabaseConfigured) {
    const { data } = await supabase.from('assignments').select('id').eq('id', assignmentId).eq('owner_id', userId).single();
    return Boolean(data);
  }
  const all = serverDb.get('assignments');
  return all.some((a) => a.id === assignmentId && a.owner_id === userId);
}

// GET /api/visits
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('visits')
        .select('*')
        .eq('owner_id', userId)
        .order('visit_date', { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    }

    const all = serverDb.get('visits');
    const userVisits = all.filter((v) => v.owner_id === userId);
    return res.json(userVisits);
  } catch (err) {
    console.error('Error fetching visits (server-side only):', err);
    return res.status(500).json({ error: 'Failed to fetch visits.' });
  }
});

// GET /api/visits/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('visits')
        .select('*')
        .eq('id', id)
        .eq('owner_id', userId)
        .single();
      if (error || !data) return res.status(404).json({ error: 'Visit not found.' });
      return res.json(data);
    }

    const all = serverDb.get('visits');
    const v = all.find((item) => item.id === id);
    if (!v) return res.status(404).json({ error: 'Visit not found.' });
    if (v.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });
    return res.json(v);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch visit details.' });
  }
});

// POST /api/visits
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const { assignment_id, visit_date, notes } = req.body;

    if (!assignment_id) {
      return res.status(400).json({ error: 'assignment_id is required.' });
    }

    // Anti-IDOR check
    const ownsAsg = await verifyAssignmentOwnership(assignment_id, userId);
    if (!ownsAsg) {
      return res.status(403).json({ error: 'Invalid or unauthorized assignment reference.' });
    }

    const dateErr = validateIsoDate(visit_date || new Date().toISOString().slice(0, 10), 'Visit date');
    if (dateErr) return res.status(400).json({ error: dateErr });

    const row = {
      owner_id: userId,
      assignment_id,
      visit_date: visit_date ? visit_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      notes: sanitizeString(notes, 1000) || null,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('visits').insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    row.id = 'vis_' + Math.random().toString(36).substring(2, 11);
    row.created_at = new Date().toISOString();
    serverDb.insert('visits', row);
    return res.status(201).json(row);
  } catch (err) {
    console.error('Error recording visit (server-side only):', err);
    return res.status(500).json({ error: 'Failed to record visit.' });
  }
});

// PUT /api/visits/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { visit_date, notes } = req.body;

    const updates = {};
    if (visit_date !== undefined) {
      const dateErr = validateIsoDate(visit_date, 'Visit date');
      if (dateErr) return res.status(400).json({ error: dateErr });
      updates.visit_date = visit_date.slice(0, 10);
    }
    if (notes !== undefined) updates.notes = sanitizeString(notes, 1000) || null;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('visits')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', userId)
        .select()
        .single();
      if (error) throw error;
      return res.json(data);
    }

    const all = serverDb.get('visits');
    const existing = all.find((v) => v.id === id);
    if (!existing) return res.status(404).json({ error: 'Visit not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    const updated = serverDb.update('visits', id, updates);
    return res.json(updated);
  } catch (err) {
    console.error('Error updating visit (server-side only):', err);
    return res.status(500).json({ error: 'Failed to update visit.' });
  }
});

// DELETE /api/visits/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('visits').delete().eq('id', id).eq('owner_id', userId);
      if (error) throw error;
      return res.json({ success: true, message: 'Visit deleted.' });
    }

    const all = serverDb.get('visits');
    const existing = all.find((v) => v.id === id);
    if (!existing) return res.status(404).json({ error: 'Visit not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    serverDb.delete('visits', id);
    return res.json({ success: true, message: 'Visit deleted.' });
  } catch (err) {
    console.error('Error deleting visit (server-side only):', err);
    return res.status(500).json({ error: 'Failed to delete visit.' });
  }
});

export default router;
