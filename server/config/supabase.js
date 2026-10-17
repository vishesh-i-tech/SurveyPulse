import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({ path: '.env.local' });
dotenv.config(); // fallback to .env

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseServiceKey &&
  supabaseUrl !== 'https://your-project-id.supabase.co' &&
  !supabaseUrl.includes('your-project-id')
);

let realClient = null;
if (isSupabaseConfigured) {
  realClient = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

// -------------------------------------------------------------
// Server-Side Local Storage Fallback Engine (when no live cloud keys configured)
// -------------------------------------------------------------
const BUNDLED_DB = path.join(__dirname, '..', '..', '.server_db.json');
const DB_FILE = process.env.VERCEL ? path.join('/tmp', '.server_db.json') : BUNDLED_DB;

function readDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(raw);
    }
    if (process.env.VERCEL && fs.existsSync(BUNDLED_DB)) {
      const raw = fs.readFileSync(BUNDLED_DB, 'utf-8');
      const parsed = JSON.parse(raw);
      writeDb(parsed);
      return parsed;
    }
  } catch (e) {
    console.error('Error reading server db file:', e);
  }
  return {
    users: [],
    companies: [],
    consignments: [],
    surveyors: [],
    assignments: [],
    visits: [],
    payments: [],
    feedback: [],
  };
}

function writeDb(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error writing server db file:', e);
  }
}

// Seed initial demo data for User A if file does not exist
function initServerSeed() {
  const db = readDb();
  let changed = false;

  if (!db.users) db.users = [];

  if (!db.users.some(u => u.email.toLowerCase() === 'admin@surveypulse.com')) {
    const demoAdminId = 'demo-admin-id';
    db.users.push({
      id: demoAdminId,
      name: 'Admin Demo',
      email: 'admin@surveypulse.com',
      password_hash: '$2a$10$m1r.JBoVbaPm5GUY2hUAGOTFt6KNrJ0MgEv17g.b79TDOtONJL9KG', // Admin@1234
      role: 'admin',
      created_at: new Date().toISOString()
    });
    changed = true;
  }

  if (!db.users.some(u => u.email.toLowerCase() === 'respondent@surveypulse.com')) {
    const demoSurveyorId = 'demo-surveyor-id';
    db.users.push({
      id: demoSurveyorId,
      name: 'Surveyor Demo',
      email: 'respondent@surveypulse.com',
      password_hash: '$2a$10$R.V5um5FazoLdKJFh3KT0ueKTEIOT9pcaVLPZBM6aYwiyUi0qVgci', // Respondent@1234
      role: 'respondent',
      created_at: new Date().toISOString()
    });
    changed = true;
  }

  if (db.companies.length === 0) {
    const demoAdminId = 'demo-admin-id';

    db.companies.push({
      id: 'comp-1',
      owner_id: demoAdminId,
      name: 'RCS Mumbai & Western Region',
      contact_person: 'Vikram Mehta',
      mobile: '9820198201',
      whatsapp: '9820198201',
      email: 'claims@rcsmumbai.com',
      office_location: 'Nariman Point, Mumbai',
      payment_terms: 'Net 30 Days',
      default_charge: 12500,
      notes: 'Priority corporate head surveyor',
      created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
    });

    db.surveyors.push({
      id: 'surv-1',
      owner_id: demoAdminId,
      name: 'Suresh Patidar',
      mobile: '9826011223',
      whatsapp: '9826011223',
      city: 'Indore',
      state: 'Madhya Pradesh',
      address: 'Vijay Nagar, Indore',
      bank_details: 'HDFC Bank - A/C 5010023412',
      upi_id: 'suresh@upi',
      per_visit_charge: 2500,
      travel_charge: 500,
      experience: '8 years',
      availability: 'All days',
      notes: 'Very prompt in Indore & Ujjain area',
      created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
    });

    db.consignments.push({
      id: 'cons-1',
      owner_id: demoAdminId,
      company_id: 'comp-1',
      ref_id: 'C001-IND-2026',
      received_date: new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 10),
      product: 'Industrial Boiler Breakdown',
      location: 'Pithampur Industrial Area',
      state: 'Madhya Pradesh',
      insured_name: 'Mahalaxmi Fabricators Pvt Ltd',
      contact_person: 'Mr. Arvind Gupta',
      contact_number: '9826198261',
      agreed_charge: 12500,
      additional_charges: [{ id: 'add-1', amount: 1500, note: 'Special night visit' }],
      status: 'In Progress',
      remarks: 'Preliminary inspection completed.',
      custom: 'Insurer: National Insurance Co.',
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    });

    db.assignments.push({
      id: 'asg-1',
      owner_id: demoAdminId,
      consignment_id: 'cons-1',
      surveyor_id: 'surv-1',
      ad_hoc_name: '',
      ad_hoc_mobile: '',
      status: 'In Progress',
      payable: 2500,
      paid: 1000,
      advance: 500,
      notes: 'Initial inspection completed on 4th Sept',
      assigned_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    });

    db.visits.push({
      id: 'vis-1',
      owner_id: demoAdminId,
      assignment_id: 'asg-1',
      visit_date: new Date(Date.now() - 86400000 * 1).toISOString().slice(0, 10),
      notes: 'Conducted on-site inspection, photographed burner assembly.',
      created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
    });

    db.payments.push({
      id: 'pay-1',
      owner_id: demoAdminId,
      consignment_id: 'cons-1',
      head_surveyor_id: 'comp-1',
      amount: 8000,
      date: new Date(Date.now() - 86400000 * 1).toISOString().slice(0, 10),
      mode: 'NEFT',
      txn_id: 'NEFT2026090401',
      notes: 'Part advance payment from RCS Mumbai',
      status: 'Completed',
      created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
    });

    writeDb(db);
    changed = false;
  }

  if (changed) {
    writeDb(db);
  }
}

initServerSeed();

export const serverDb = {
  get(table) {
    const db = readDb();
    return db[table] || [];
  },
  insert(table, row) {
    const db = readDb();
    if (!db[table]) db[table] = [];
    db[table].push(row);
    writeDb(db);
    return row;
  },
  update(table, id, updates) {
    const db = readDb();
    if (!db[table]) return null;
    const idx = db[table].findIndex(item => item.id === id);
    if (idx === -1) return null;
    db[table][idx] = { ...db[table][idx], ...updates, updated_at: new Date().toISOString() };
    writeDb(db);
    return db[table][idx];
  },
  delete(table, id) {
    const db = readDb();
    if (!db[table]) return false;
    db[table] = db[table].filter(item => item.id !== id);
    writeDb(db);
    return true;
  },
  deleteWhere(table, predicate) {
    const db = readDb();
    if (!db[table]) return false;
    db[table] = db[table].filter(item => !predicate(item));
    writeDb(db);
    return true;
  }
};

export const supabase = realClient;
