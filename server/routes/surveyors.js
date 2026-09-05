import { Router } from 'express';
import { supabase, isSupabaseConfigured, serverDb } from '../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';
import { sanitizeString, validateNonNegativeNumber } from '../utils/security.js';

const router = Router();
router.use(authenticateToken);

// GET /api/surveyors
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('surveyors')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    }

    const all = serverDb.get('surveyors');
    const userSurveyors = all.filter((s) => s.owner_id === userId);
    return res.json(userSurveyors);
  } catch (err) {
    console.error('Error fetching surveyors (server-side only):', err);
    return res.status(500).json({ error: 'Failed to fetch surveyors.' });
  }
});

// GET /api/surveyors/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('surveyors')
        .select('*')
        .eq('id', id)
        .eq('owner_id', userId)
        .single();
      if (error || !data) return res.status(404).json({ error: 'Surveyor not found.' });
      return res.json(data);
    }

    const all = serverDb.get('surveyors');
    const s = all.find((item) => item.id === id);
    if (!s) return res.status(404).json({ error: 'Surveyor not found.' });
    if (s.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });
    return res.json(s);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch surveyor details.' });
  }
});

// POST /api/surveyors
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      name, mobile, whatsapp, city, state, address,
      bank_details, upi_id, per_visit_charge, travel_charge,
      experience, availability, notes,
    } = req.body;

    const cleanName = sanitizeString(name, 150);
    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ error: 'Surveyor name is required.' });
    }

    const pvcErr = validateNonNegativeNumber(per_visit_charge || 0, 'Per-visit charge');
    if (pvcErr) return res.status(400).json({ error: pvcErr });

    const tcErr = validateNonNegativeNumber(travel_charge || 0, 'Travel charge');
    if (tcErr) return res.status(400).json({ error: tcErr });

    const row = {
      owner_id: userId,
      name: cleanName,
      mobile: sanitizeString(mobile, 50) || null,
      whatsapp: sanitizeString(whatsapp, 50) || null,
      city: sanitizeString(city, 100) || null,
      state: sanitizeString(state, 100) || null,
      address: sanitizeString(address, 300) || null,
      bank_details: sanitizeString(bank_details, 300) || null,
      upi_id: sanitizeString(upi_id, 100) || null,
      per_visit_charge: Math.round((Number(per_visit_charge) || 0) * 100) / 100,
      travel_charge: Math.round((Number(travel_charge) || 0) * 100) / 100,
      experience: sanitizeString(experience, 100) || null,
      availability: sanitizeString(availability, 100) || null,
      notes: sanitizeString(notes, 1000) || null,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('surveyors').insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    row.id = 'surv_' + Math.random().toString(36).substring(2, 11);
    row.created_at = new Date().toISOString();
    serverDb.insert('surveyors', row);
    return res.status(201).json(row);
  } catch (err) {
    console.error('Error creating surveyor (server-side only):', err);
    return res.status(500).json({ error: 'Failed to create surveyor.' });
  }
});

// PUT /api/surveyors/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const {
      name, mobile, whatsapp, city, state, address,
      bank_details, upi_id, per_visit_charge, travel_charge,
      experience, availability, notes,
    } = req.body;

    const updates = {};
    if (name !== undefined) {
      const cleanName = sanitizeString(name, 150);
      if (!cleanName) return res.status(400).json({ error: 'Surveyor name is required.' });
      updates.name = cleanName;
    }

    if (mobile !== undefined) updates.mobile = sanitizeString(mobile, 50) || null;
    if (whatsapp !== undefined) updates.whatsapp = sanitizeString(whatsapp, 50) || null;
    if (city !== undefined) updates.city = sanitizeString(city, 100) || null;
    if (state !== undefined) updates.state = sanitizeString(state, 100) || null;
    if (address !== undefined) updates.address = sanitizeString(address, 300) || null;
    if (bank_details !== undefined) updates.bank_details = sanitizeString(bank_details, 300) || null;
    if (upi_id !== undefined) updates.upi_id = sanitizeString(upi_id, 100) || null;

    if (per_visit_charge !== undefined) {
      const err = validateNonNegativeNumber(per_visit_charge, 'Per-visit charge');
      if (err) return res.status(400).json({ error: err });
      updates.per_visit_charge = Math.round(Number(per_visit_charge) * 100) / 100;
    }

    if (travel_charge !== undefined) {
      const err = validateNonNegativeNumber(travel_charge, 'Travel charge');
      if (err) return res.status(400).json({ error: err });
      updates.travel_charge = Math.round(Number(travel_charge) * 100) / 100;
    }

    if (experience !== undefined) updates.experience = sanitizeString(experience, 100) || null;
    if (availability !== undefined) updates.availability = sanitizeString(availability, 100) || null;
    if (notes !== undefined) updates.notes = sanitizeString(notes, 1000) || null;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('surveyors')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', userId)
        .select()
        .single();
      if (error) throw error;
      return res.json(data);
    }

    const all = serverDb.get('surveyors');
    const existing = all.find((s) => s.id === id);
    if (!existing) return res.status(404).json({ error: 'Surveyor not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    const updated = serverDb.update('surveyors', id, updates);
    return res.json(updated);
  } catch (err) {
    console.error('Error updating surveyor (server-side only):', err);
    return res.status(500).json({ error: 'Failed to update surveyor.' });
  }
});

// DELETE /api/surveyors/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('surveyors').delete().eq('id', id).eq('owner_id', userId);
      if (error) throw error;
      return res.json({ success: true, message: 'Surveyor deleted.' });
    }

    const all = serverDb.get('surveyors');
    const existing = all.find((s) => s.id === id);
    if (!existing) return res.status(404).json({ error: 'Surveyor not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    serverDb.delete('surveyors', id);
    return res.json({ success: true, message: 'Surveyor deleted.' });
  } catch (err) {
    console.error('Error deleting surveyor (server-side only):', err);
    return res.status(500).json({ error: 'Failed to delete surveyor.' });
  }
});

export default router;
