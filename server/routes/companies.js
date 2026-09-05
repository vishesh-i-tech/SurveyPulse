import { Router } from 'express';
import { supabase, isSupabaseConfigured, serverDb } from '../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';
import { sanitizeString, validateNonNegativeNumber, validateEmail } from '../utils/security.js';

const router = Router();
router.use(authenticateToken);

// GET /api/companies
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    }

    const all = serverDb.get('companies');
    const userCompanies = all.filter((c) => c.owner_id === userId);
    return res.json(userCompanies);
  } catch (err) {
    console.error('Error fetching companies (server-side only):', err);
    return res.status(500).json({ error: 'Failed to fetch companies.' });
  }
});

// GET /api/companies/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('companies')
        .select('*')
        .eq('id', id)
        .eq('owner_id', userId)
        .single();
      if (error || !data) return res.status(404).json({ error: 'Company not found.' });
      return res.json(data);
    }

    const all = serverDb.get('companies');
    const c = all.find((item) => item.id === id);
    if (!c) return res.status(404).json({ error: 'Company not found.' });
    if (c.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });
    return res.json(c);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch company details.' });
  }
});

// POST /api/companies
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      name, contact_person, mobile, whatsapp, email,
      office_location, payment_terms, default_charge, notes,
    } = req.body;

    const cleanName = sanitizeString(name, 150);
    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ error: 'Company name (minimum 2 characters) is required.' });
    }

    const chargeErr = validateNonNegativeNumber(default_charge || 0, 'Default survey charge');
    if (chargeErr) return res.status(400).json({ error: chargeErr });

    const row = {
      owner_id: userId,
      name: cleanName,
      contact_person: sanitizeString(contact_person, 150) || null,
      mobile: sanitizeString(mobile, 50) || null,
      whatsapp: sanitizeString(whatsapp, 50) || null,
      email: email && validateEmail(email) ? email.trim().toLowerCase() : null,
      office_location: sanitizeString(office_location, 200) || null,
      payment_terms: sanitizeString(payment_terms, 150) || null,
      default_charge: Math.round((Number(default_charge) || 0) * 100) / 100,
      notes: sanitizeString(notes, 1000) || null,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('companies').insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    row.id = 'comp_' + Math.random().toString(36).substring(2, 11);
    row.created_at = new Date().toISOString();
    serverDb.insert('companies', row);
    return res.status(201).json(row);
  } catch (err) {
    console.error('Error creating company (server-side only):', err);
    return res.status(500).json({ error: 'Failed to create company.' });
  }
});

// PUT /api/companies/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const {
      name, contact_person, mobile, whatsapp, email,
      office_location, payment_terms, default_charge, notes,
    } = req.body;

    const updates = {};
    if (name !== undefined) {
      const cleanName = sanitizeString(name, 150);
      if (!cleanName) return res.status(400).json({ error: 'Company name is required.' });
      updates.name = cleanName;
    }

    if (contact_person !== undefined) updates.contact_person = sanitizeString(contact_person, 150) || null;
    if (mobile !== undefined) updates.mobile = sanitizeString(mobile, 50) || null;
    if (whatsapp !== undefined) updates.whatsapp = sanitizeString(whatsapp, 50) || null;
    if (email !== undefined) updates.email = email && validateEmail(email) ? email.trim().toLowerCase() : null;
    if (office_location !== undefined) updates.office_location = sanitizeString(office_location, 200) || null;
    if (payment_terms !== undefined) updates.payment_terms = sanitizeString(payment_terms, 150) || null;
    if (default_charge !== undefined) {
      const err = validateNonNegativeNumber(default_charge, 'Default survey charge');
      if (err) return res.status(400).json({ error: err });
      updates.default_charge = Math.round(Number(default_charge) * 100) / 100;
    }
    if (notes !== undefined) updates.notes = sanitizeString(notes, 1000) || null;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('companies')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', userId)
        .select()
        .single();
      if (error) throw error;
      return res.json(data);
    }

    const all = serverDb.get('companies');
    const existing = all.find((c) => c.id === id);
    if (!existing) return res.status(404).json({ error: 'Company not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    const updated = serverDb.update('companies', id, updates);
    return res.json(updated);
  } catch (err) {
    console.error('Error updating company (server-side only):', err);
    return res.status(500).json({ error: 'Failed to update company.' });
  }
});

// DELETE /api/companies/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('companies').delete().eq('id', id).eq('owner_id', userId);
      if (error) throw error;
      return res.json({ success: true, message: 'Company deleted.' });
    }

    const all = serverDb.get('companies');
    const existing = all.find((c) => c.id === id);
    if (!existing) return res.status(404).json({ error: 'Company not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    serverDb.delete('companies', id);
    return res.json({ success: true, message: 'Company deleted.' });
  } catch (err) {
    console.error('Error deleting company (server-side only):', err);
    return res.status(500).json({ error: 'Failed to delete company.' });
  }
});

export default router;
