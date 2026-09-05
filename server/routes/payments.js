import { Router } from 'express';
import { supabase, isSupabaseConfigured, serverDb } from '../config/supabase.js';
import { authenticateToken } from '../middleware/auth.js';
import {
  sanitizeString,
  validatePositiveNumber,
  validateIsoDate,
  validateEnum,
} from '../utils/security.js';

const router = Router();
router.use(authenticateToken);

const ALLOWED_PAY_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];

/**
 * Verify consignment belongs to user
 */
async function verifyConsignmentOwnership(consignmentId, userId) {
  if (!consignmentId) return true;
  if (isSupabaseConfigured) {
    const { data } = await supabase.from('consignments').select('id').eq('id', consignmentId).eq('owner_id', userId).single();
    return Boolean(data);
  }
  const all = serverDb.get('consignments');
  return all.some((c) => c.id === consignmentId && c.owner_id === userId);
}

/**
 * Verify company belongs to user
 */
async function verifyCompanyOwnership(companyId, userId) {
  if (!companyId) return true;
  if (isSupabaseConfigured) {
    const { data } = await supabase.from('companies').select('id').eq('id', companyId).eq('owner_id', userId).single();
    return Boolean(data);
  }
  const all = serverDb.get('companies');
  return all.some((c) => c.id === companyId && c.owner_id === userId);
}

// GET /api/payments
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    }

    const all = serverDb.get('payments');
    const userPayments = all.filter((p) => p.owner_id === userId);
    return res.json(userPayments);
  } catch (err) {
    console.error('Error fetching payments (server-side only):', err);
    return res.status(500).json({ error: 'Failed to fetch payments.' });
  }
});

// GET /api/payments/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('id', id)
        .eq('owner_id', userId)
        .single();
      if (error || !data) return res.status(404).json({ error: 'Payment record not found.' });
      return res.json(data);
    }

    const all = serverDb.get('payments');
    const p = all.find((item) => item.id === id);
    if (!p) return res.status(404).json({ error: 'Payment record not found.' });
    if (p.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });
    return res.json(p);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch payment details.' });
  }
});

// POST /api/payments (Financial Record Creation with Strict Validation)
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const { consignment_id, head_surveyor_id, assignment_id, amount, date, mode, txn_id, notes, status } = req.body;

    // 1. Financial validation: Positive amount
    const amtErr = validatePositiveNumber(amount, 'Payment amount');
    if (amtErr) {
      return res.status(400).json({ error: amtErr });
    }

    // 2. Date validation
    const dateErr = validateIsoDate(date || new Date().toISOString().slice(0, 10), 'Payment date');
    if (dateErr) {
      return res.status(400).json({ error: dateErr });
    }

    // 3. Mode validation
    const cleanMode = mode || 'UPI';
    const modeErr = validateEnum(cleanMode, ALLOWED_PAY_MODES, 'payment mode');
    if (modeErr) {
      return res.status(400).json({ error: modeErr });
    }

    // 4. Relational ownership validation (prevent IDOR)
    if (consignment_id) {
      const ownsCons = await verifyConsignmentOwnership(consignment_id, userId);
      if (!ownsCons) {
        return res.status(403).json({ error: 'Invalid or unauthorized consignment reference.' });
      }
    }
    if (head_surveyor_id) {
      const ownsComp = await verifyCompanyOwnership(head_surveyor_id, userId);
      if (!ownsComp) {
        return res.status(403).json({ error: 'Invalid or unauthorized company reference.' });
      }
    }

    const row = {
      owner_id: userId,
      consignment_id: consignment_id || null,
      head_surveyor_id: head_surveyor_id || null,
      assignment_id: assignment_id || null,
      amount: Math.round(Number(amount) * 100) / 100, // precise currency rounding
      date: date ? date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      mode: cleanMode,
      txn_id: sanitizeString(txn_id, 100) || null,
      notes: sanitizeString(notes, 1000) || null,
      status: sanitizeString(status, 50) || 'Completed',
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('payments').insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    row.id = 'pay_' + Math.random().toString(36).substring(2, 11);
    row.created_at = new Date().toISOString();
    serverDb.insert('payments', row);
    return res.status(201).json(row);
  } catch (err) {
    console.error('Error recording payment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to record payment.' });
  }
});

// PUT /api/payments/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { amount, date, mode, txn_id, notes, status } = req.body;

    const updates = {};

    if (amount !== undefined) {
      const amtErr = validatePositiveNumber(amount, 'Payment amount');
      if (amtErr) return res.status(400).json({ error: amtErr });
      updates.amount = Math.round(Number(amount) * 100) / 100;
    }

    if (date !== undefined) {
      const dateErr = validateIsoDate(date, 'Payment date');
      if (dateErr) return res.status(400).json({ error: dateErr });
      updates.date = date.slice(0, 10);
    }

    if (mode !== undefined) {
      const modeErr = validateEnum(mode, ALLOWED_PAY_MODES, 'payment mode');
      if (modeErr) return res.status(400).json({ error: modeErr });
      updates.mode = mode;
    }

    if (txn_id !== undefined) updates.txn_id = sanitizeString(txn_id, 100) || null;
    if (notes !== undefined) updates.notes = sanitizeString(notes, 1000) || null;
    if (status !== undefined) updates.status = sanitizeString(status, 50) || null;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('payments')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', userId)
        .select()
        .single();
      if (error) throw error;
      return res.json(data);
    }

    const all = serverDb.get('payments');
    const existing = all.find((p) => p.id === id);
    if (!existing) return res.status(404).json({ error: 'Payment record not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    const updated = serverDb.update('payments', id, updates);
    return res.json(updated);
  } catch (err) {
    console.error('Error updating payment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to update payment.' });
  }
});

// DELETE /api/payments/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('payments').delete().eq('id', id).eq('owner_id', userId);
      if (error) throw error;
      return res.json({ success: true, message: 'Payment record deleted.' });
    }

    const all = serverDb.get('payments');
    const existing = all.find((p) => p.id === id);
    if (!existing) return res.status(404).json({ error: 'Payment record not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    serverDb.delete('payments', id);
    return res.json({ success: true, message: 'Payment record deleted.' });
  } catch (err) {
    console.error('Error deleting payment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to delete payment.' });
  }
});

export default router;
