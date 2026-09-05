import { Router } from 'express';
import { supabase, isSupabaseConfigured, serverDb } from '../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';
import {
  sanitizeString,
  validateNonNegativeNumber,
  validateEnum,
  validateIsoDate,
} from '../utils/security.js';

const router = Router();
router.use(authenticateToken);

const ALLOWED_STATUSES = [
  'New', 'Surveyor Assigned', 'Visit Scheduled',
  'In Progress', 'JIR Received', 'Completed',
  'Payment Pending', 'Closed',
];

async function verifyCompanyOwnership(companyId, userId) {
  if (!companyId) return true;
  if (isSupabaseConfigured) {
    const { data } = await supabase.from('companies').select('id').eq('id', companyId).eq('owner_id', userId).single();
    return Boolean(data);
  }
  const all = serverDb.get('companies');
  return all.some((c) => c.id === companyId && c.owner_id === userId);
}

// GET /api/consignments
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('consignments')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    }

    const all = serverDb.get('consignments');
    const userConsignments = all.filter((c) => c.owner_id === userId);
    return res.json(userConsignments);
  } catch (err) {
    console.error('Error fetching consignments (server-side only):', err);
    return res.status(500).json({ error: 'Failed to fetch consignments.' });
  }
});

// GET /api/consignments/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('consignments')
        .select('*')
        .eq('id', id)
        .eq('owner_id', userId)
        .single();
      if (error || !data) return res.status(404).json({ error: 'Consignment not found.' });
      return res.json(data);
    }

    const all = serverDb.get('consignments');
    const c = all.find((item) => item.id === id);
    if (!c) return res.status(404).json({ error: 'Consignment not found.' });
    if (c.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });
    return res.json(c);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch consignment details.' });
  }
});

// POST /api/consignments
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      company_id, ref_id, received_date, product, location, state,
      insured_name, contact_person, contact_number, agreed_charge,
      additional_charges, status, remarks, custom,
    } = req.body;

    // Relational ownership verification (anti-IDOR)
    if (company_id) {
      const ownsCompany = await verifyCompanyOwnership(company_id, userId);
      if (!ownsCompany) {
        return res.status(403).json({ error: 'Invalid or unauthorized head surveyor company.' });
      }
    }

    // Financial validation: agreed charge >= 0
    const chgErr = validateNonNegativeNumber(agreed_charge || 0, 'Agreed survey charge');
    if (chgErr) return res.status(400).json({ error: chgErr });

    const cleanStatus = status || 'New';
    const statusErr = validateEnum(cleanStatus, ALLOWED_STATUSES, 'consignment status');
    if (statusErr) return res.status(400).json({ error: statusErr });

    // Validate additional charges
    let cleanAddCharges = [];
    if (Array.isArray(additional_charges)) {
      cleanAddCharges = additional_charges.map((ac) => ({
        id: sanitizeString(ac.id, 50) || Math.random().toString(36).slice(2, 9),
        amount: Math.max(0, Number(ac.amount) || 0),
        note: sanitizeString(ac.note, 200) || '',
      }));
    }

    const row = {
      owner_id: userId,
      company_id: company_id || null,
      ref_id: sanitizeString(ref_id, 100) || null,
      received_date: received_date ? received_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      product: sanitizeString(product, 150) || null,
      location: sanitizeString(location, 150) || null,
      state: sanitizeString(state, 100) || null,
      insured_name: sanitizeString(insured_name, 200) || null,
      contact_person: sanitizeString(contact_person, 150) || null,
      contact_number: sanitizeString(contact_number, 50) || null,
      agreed_charge: Math.round((Number(agreed_charge) || 0) * 100) / 100,
      additional_charges: cleanAddCharges,
      status: cleanStatus,
      remarks: sanitizeString(remarks, 1000) || null,
      custom: sanitizeString(custom, 1000) || null,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('consignments').insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    row.id = 'cons_' + Math.random().toString(36).substring(2, 11);
    row.created_at = new Date().toISOString();
    serverDb.insert('consignments', row);
    return res.status(201).json(row);
  } catch (err) {
    console.error('Error creating consignment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to create consignment.' });
  }
});

// PUT /api/consignments/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const {
      company_id, ref_id, received_date, product, location, state,
      insured_name, contact_person, contact_number, agreed_charge,
      additional_charges, status, remarks, custom,
    } = req.body;

    const updates = {};

    if (company_id !== undefined) {
      if (company_id) {
        const ownsComp = await verifyCompanyOwnership(company_id, userId);
        if (!ownsComp) return res.status(403).json({ error: 'Invalid or unauthorized head surveyor company.' });
      }
      updates.company_id = company_id || null;
    }

    if (ref_id !== undefined) updates.ref_id = sanitizeString(ref_id, 100) || null;
    if (received_date !== undefined) updates.received_date = received_date ? received_date.slice(0, 10) : null;
    if (product !== undefined) updates.product = sanitizeString(product, 150) || null;
    if (location !== undefined) updates.location = sanitizeString(location, 150) || null;
    if (state !== undefined) updates.state = sanitizeString(state, 100) || null;
    if (insured_name !== undefined) updates.insured_name = sanitizeString(insured_name, 200) || null;
    if (contact_person !== undefined) updates.contact_person = sanitizeString(contact_person, 150) || null;
    if (contact_number !== undefined) updates.contact_number = sanitizeString(contact_number, 50) || null;

    if (agreed_charge !== undefined) {
      const err = validateNonNegativeNumber(agreed_charge, 'Agreed survey charge');
      if (err) return res.status(400).json({ error: err });
      updates.agreed_charge = Math.round(Number(agreed_charge) * 100) / 100;
    }

    if (additional_charges !== undefined) {
      updates.additional_charges = Array.isArray(additional_charges)
        ? additional_charges.map((ac) => ({
            id: sanitizeString(ac.id, 50) || Math.random().toString(36).slice(2, 9),
            amount: Math.max(0, Number(ac.amount) || 0),
            note: sanitizeString(ac.note, 200) || '',
          }))
        : [];
    }

    if (status !== undefined) {
      const statusErr = validateEnum(status, ALLOWED_STATUSES, 'consignment status');
      if (statusErr) return res.status(400).json({ error: statusErr });
      updates.status = status;
    }

    if (remarks !== undefined) updates.remarks = sanitizeString(remarks, 1000) || null;
    if (custom !== undefined) updates.custom = sanitizeString(custom, 1000) || null;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('consignments')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', userId)
        .select()
        .single();
      if (error) throw error;
      return res.json(data);
    }

    const all = serverDb.get('consignments');
    const existing = all.find((c) => c.id === id);
    if (!existing) return res.status(404).json({ error: 'Consignment not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    const updated = serverDb.update('consignments', id, updates);
    return res.json(updated);
  } catch (err) {
    console.error('Error updating consignment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to update consignment.' });
  }
});

// DELETE /api/consignments/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      await supabase.from('payments').delete().eq('consignment_id', id).eq('owner_id', userId);
      await supabase.from('assignments').delete().eq('consignment_id', id).eq('owner_id', userId);
      const { error } = await supabase.from('consignments').delete().eq('id', id).eq('owner_id', userId);
      if (error) throw error;
      return res.json({ success: true, message: 'Consignment deleted.' });
    }

    const all = serverDb.get('consignments');
    const existing = all.find((c) => c.id === id);
    if (!existing) return res.status(404).json({ error: 'Consignment not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    serverDb.deleteWhere('payments', (p) => p.consignment_id === id && p.owner_id === userId);
    serverDb.deleteWhere('assignments', (a) => a.consignment_id === id && a.owner_id === userId);
    serverDb.delete('consignments', id);
    return res.json({ success: true, message: 'Consignment deleted.' });
  } catch (err) {
    console.error('Error deleting consignment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to delete consignment.' });
  }
});

export default router;
