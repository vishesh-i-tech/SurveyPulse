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

const ALLOWED_ASG_STATUSES = ['Assigned', 'In Progress', 'Completed', 'Cancelled'];

async function verifyConsignmentOwnership(consignmentId, userId) {
  if (!consignmentId) return false;
  if (isSupabaseConfigured) {
    const { data } = await supabase.from('consignments').select('id').eq('id', consignmentId).eq('owner_id', userId).single();
    return Boolean(data);
  }
  const all = serverDb.get('consignments');
  return all.some((c) => c.id === consignmentId && c.owner_id === userId);
}

async function verifySurveyorOwnership(surveyorId, userId) {
  if (!surveyorId) return true;
  if (isSupabaseConfigured) {
    const { data } = await supabase.from('surveyors').select('id').eq('id', surveyorId).eq('owner_id', userId).single();
    return Boolean(data);
  }
  const all = serverDb.get('surveyors');
  return all.some((s) => s.id === surveyorId && s.owner_id === userId);
}

// GET /api/assignments
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.json(data || []);
    }

    const all = serverDb.get('assignments');
    const userAssignments = all.filter((a) => a.owner_id === userId);
    return res.json(userAssignments);
  } catch (err) {
    console.error('Error fetching assignments (server-side only):', err);
    return res.status(500).json({ error: 'Failed to fetch assignments.' });
  }
});

// GET /api/assignments/:id
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', id)
        .eq('owner_id', userId)
        .single();
      if (error || !data) return res.status(404).json({ error: 'Assignment not found.' });
      return res.json(data);
    }

    const all = serverDb.get('assignments');
    const a = all.find((item) => item.id === id);
    if (!a) return res.status(404).json({ error: 'Assignment not found.' });
    if (a.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });
    return res.json(a);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch assignment details.' });
  }
});

// POST /api/assignments
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      consignment_id, surveyor_id, ad_hoc_name, ad_hoc_mobile,
      status, payable, paid, advance, notes, visits,
    } = req.body;

    if (!consignment_id) {
      return res.status(400).json({ error: 'consignment_id is required.' });
    }

    // 1. Relational ownership validation (prevent IDOR)
    const ownsCons = await verifyConsignmentOwnership(consignment_id, userId);
    if (!ownsCons) {
      return res.status(403).json({ error: 'Invalid or unauthorized consignment.' });
    }

    if (surveyor_id) {
      const ownsSurv = await verifySurveyorOwnership(surveyor_id, userId);
      if (!ownsSurv) {
        return res.status(403).json({ error: 'Invalid or unauthorized surveyor.' });
      }
    }

    // 2. Financial validation
    const payableErr = validateNonNegativeNumber(payable || 0, 'Payable amount');
    if (payableErr) return res.status(400).json({ error: payableErr });

    const paidErr = validateNonNegativeNumber(paid || 0, 'Paid amount');
    if (paidErr) return res.status(400).json({ error: paidErr });

    const advErr = validateNonNegativeNumber(advance || 0, 'Advance amount');
    if (advErr) return res.status(400).json({ error: advErr });

    const cleanStatus = status || 'Assigned';
    const statusErr = validateEnum(cleanStatus, ALLOWED_ASG_STATUSES, 'assignment status');
    if (statusErr) return res.status(400).json({ error: statusErr });

    const row = {
      owner_id: userId,
      consignment_id,
      surveyor_id: surveyor_id || null,
      ad_hoc_name: sanitizeString(ad_hoc_name, 100) || null,
      ad_hoc_mobile: sanitizeString(ad_hoc_mobile, 20) || null,
      status: cleanStatus,
      payable: Math.round((Number(payable) || 0) * 100) / 100,
      paid: Math.round((Number(paid) || 0) * 100) / 100,
      advance: Math.round((Number(advance) || 0) * 100) / 100,
      notes: sanitizeString(notes, 1000) || null,
      assigned_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('assignments').insert(row).select().single();
      if (error) throw error;

      // Handle embedded visits
      if (visits && Array.isArray(visits) && visits.length > 0) {
        for (const v of visits) {
          await supabase.from('visits').insert({
            owner_id: userId,
            assignment_id: data.id,
            visit_date: v.date ? v.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            notes: sanitizeString(v.note, 1000) || null,
          });
        }
      }

      return res.status(201).json(data);
    }

    row.id = 'asg_' + Math.random().toString(36).substring(2, 11);
    row.created_at = new Date().toISOString();
    serverDb.insert('assignments', row);

    if (visits && Array.isArray(visits) && visits.length > 0) {
      for (const v of visits) {
        serverDb.insert('visits', {
          id: 'vis_' + Math.random().toString(36).substring(2, 11),
          owner_id: userId,
          assignment_id: row.id,
          visit_date: v.date ? v.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
          notes: sanitizeString(v.note, 1000) || null,
          created_at: new Date().toISOString(),
        });
      }
    }

    return res.status(201).json(row);
  } catch (err) {
    console.error('Error creating assignment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to create assignment.' });
  }
});

// PUT /api/assignments/:id
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const {
      surveyor_id, ad_hoc_name, ad_hoc_mobile, status,
      payable, paid, advance, notes, last_payment_mode,
      last_payment_date, last_txn_id, visits,
    } = req.body;

    const updates = {};

    if (surveyor_id !== undefined) {
      if (surveyor_id) {
        const ownsSurv = await verifySurveyorOwnership(surveyor_id, userId);
        if (!ownsSurv) return res.status(403).json({ error: 'Invalid or unauthorized surveyor.' });
      }
      updates.surveyor_id = surveyor_id || null;
    }

    if (ad_hoc_name !== undefined) updates.ad_hoc_name = sanitizeString(ad_hoc_name, 100) || null;
    if (ad_hoc_mobile !== undefined) updates.ad_hoc_mobile = sanitizeString(ad_hoc_mobile, 20) || null;

    if (status !== undefined) {
      const statusErr = validateEnum(status, ALLOWED_ASG_STATUSES, 'assignment status');
      if (statusErr) return res.status(400).json({ error: statusErr });
      updates.status = status;
    }

    if (payable !== undefined) {
      const err = validateNonNegativeNumber(payable, 'Payable amount');
      if (err) return res.status(400).json({ error: err });
      updates.payable = Math.round(Number(payable) * 100) / 100;
    }

    if (paid !== undefined) {
      const err = validateNonNegativeNumber(paid, 'Paid amount');
      if (err) return res.status(400).json({ error: err });
      updates.paid = Math.round(Number(paid) * 100) / 100;
    }

    if (advance !== undefined) {
      const err = validateNonNegativeNumber(advance, 'Advance amount');
      if (err) return res.status(400).json({ error: err });
      updates.advance = Math.round(Number(advance) * 100) / 100;
    }

    if (notes !== undefined) updates.notes = sanitizeString(notes, 1000) || null;
    if (last_payment_mode !== undefined) updates.last_payment_mode = sanitizeString(last_payment_mode, 50) || null;
    if (last_payment_date !== undefined) updates.last_payment_date = last_payment_date ? last_payment_date.slice(0, 10) : null;
    if (last_txn_id !== undefined) updates.last_txn_id = sanitizeString(last_txn_id, 100) || null;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('assignments')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', userId)
        .select()
        .single();
      if (error) throw error;

      if (visits && Array.isArray(visits) && visits.length > 0) {
        for (const v of visits) {
          const vRow = {
            owner_id: userId,
            assignment_id: id,
            visit_date: v.date ? v.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            notes: sanitizeString(v.note, 1000) || null,
          };
          if (v.id && !v.id.startsWith('mock_') && !v.id.startsWith('vis_')) vRow.id = v.id;
          await supabase.from('visits').upsert(vRow);
        }
      }

      return res.json(data);
    }

    const all = serverDb.get('assignments');
    const existing = all.find((a) => a.id === id);
    if (!existing) return res.status(404).json({ error: 'Assignment not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    const updated = serverDb.update('assignments', id, updates);

    if (visits && Array.isArray(visits) && visits.length > 0) {
      for (const v of visits) {
        if (v.id && serverDb.get('visits').some((vis) => vis.id === v.id)) {
          serverDb.update('visits', v.id, {
            visit_date: v.date ? v.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            notes: sanitizeString(v.note, 1000) || null,
          });
        } else {
          serverDb.insert('visits', {
            id: v.id || ('vis_' + Math.random().toString(36).substring(2, 11)),
            owner_id: userId,
            assignment_id: id,
            visit_date: v.date ? v.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            notes: sanitizeString(v.note, 1000) || null,
            created_at: new Date().toISOString(),
          });
        }
      }
    }

    return res.json(updated);
  } catch (err) {
    console.error('Error updating assignment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to update assignment.' });
  }
});

// DELETE /api/assignments/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (isSupabaseConfigured) {
      await supabase.from('visits').delete().eq('assignment_id', id).eq('owner_id', userId);
      const { error } = await supabase.from('assignments').delete().eq('id', id).eq('owner_id', userId);
      if (error) throw error;
      return res.json({ success: true, message: 'Assignment deleted.' });
    }

    const all = serverDb.get('assignments');
    const existing = all.find((a) => a.id === id);
    if (!existing) return res.status(404).json({ error: 'Assignment not found.' });
    if (existing.owner_id !== userId) return res.status(403).json({ error: 'Access denied.' });

    serverDb.deleteWhere('visits', (v) => v.assignment_id === id && v.owner_id === userId);
    serverDb.delete('assignments', id);
    return res.json({ success: true, message: 'Assignment deleted.' });
  } catch (err) {
    console.error('Error deleting assignment (server-side only):', err);
    return res.status(500).json({ error: 'Failed to delete assignment.' });
  }
});

export default router;
