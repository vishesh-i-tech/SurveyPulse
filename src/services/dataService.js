import {
  companiesApi,
  consignmentsApi,
  surveyorsApi,
  assignmentsApi,
  paymentsApi,
  visitsApi,
  feedbackApi,
} from './apiClient';

const SEED_FALLBACK_DATA = {
  headSurveyors: [
    {
      id: 'comp-1',
      name: 'RCS Mumbai & Western Region',
      contactPerson: 'Vikram Mehta',
      mobile: '9820198201',
      whatsapp: '9820198201',
      email: 'claims@rcsmumbai.com',
      officeLocation: 'Nariman Point, Mumbai',
      paymentTerms: 'Net 30 Days',
      defaultCharge: 12500,
      notes: 'Priority corporate head surveyor',
    }
  ],
  consignments: [
    {
      id: 'cons-1',
      headSurveyorId: 'comp-1',
      refId: 'C001-IND-2026',
      receivedDate: new Date().toISOString().slice(0, 10),
      product: 'Industrial Boiler Breakdown',
      location: 'Pithampur Industrial Area',
      state: 'Madhya Pradesh',
      insuredName: 'Mahalaxmi Fabricators Pvt Ltd',
      contactPerson: 'Mr. Arvind Gupta',
      contactNumber: '9826198261',
      agreedCharge: 12500,
      additionalCharges: [{ id: 'add-1', amount: 1500, note: 'Special night visit' }],
      status: 'In Progress',
      remarks: 'Preliminary inspection completed.',
      custom: 'Insurer: National Insurance Co.',
    }
  ],
  surveyors: [
    {
      id: 'surv-1',
      name: 'Suresh Patidar',
      mobile: '9826011223',
      whatsapp: '9826011223',
      city: 'Indore',
      state: 'Madhya Pradesh',
      address: 'Vijay Nagar, Indore',
      bankDetails: 'HDFC Bank - A/C 5010023412',
      upiId: 'suresh@upi',
      perVisitCharge: 2500,
      travelCharge: 500,
      experience: '8 years',
      availability: 'All days',
      notes: 'Very prompt in Indore & Ujjain area',
    }
  ],
  assignments: [
    {
      id: 'asg-1',
      consignmentId: 'cons-1',
      surveyorId: 'surv-1',
      adHocName: '',
      adHocMobile: '',
      visits: [
        {
          id: 'vis-1',
          date: new Date().toISOString().slice(0, 10),
          note: 'Conducted on-site inspection, photographed burner assembly.'
        }
      ],
      payable: 2500,
      paid: 1000,
      advance: 500,
      notes: 'Initial inspection completed on 4th Sept',
      status: 'In Progress',
      lastPaymentMode: 'Cash',
      lastPaymentDate: new Date().toISOString().slice(0, 10),
      lastTxnId: '',
    }
  ],
  hsPayments: [
    {
      id: 'pay-1',
      headSurveyorId: 'comp-1',
      consignmentId: 'cons-1',
      amount: 8000,
      date: new Date().toISOString().slice(0, 10),
      mode: 'NEFT',
      txnId: 'NEFT2026090401',
      notes: 'Part advance payment from RCS Mumbai',
    }
  ],
  feedback: []
};

function getOfflineStore() {
  try {
    const raw = localStorage.getItem('surveypulse_offline_data');
    if (raw) return JSON.parse(raw);
  } catch {}
  return JSON.parse(JSON.stringify(SEED_FALLBACK_DATA));
}

function saveOfflineStore(data) {
  try {
    localStorage.setItem('surveypulse_offline_data', JSON.stringify(data));
  } catch {}
}

/**
 * Fetch all survey app data for the currently logged-in user via Backend REST API
 * All requests are automatically verified by JWT and scoped to the user's account
 */
export async function fetchAllUserData() {
  try {
    const [
      companiesData,
      consignmentsData,
      surveyorsData,
      assignmentsData,
      visitsData,
      paymentsData,
      feedbackData,
    ] = await Promise.all([
      companiesApi.getAll().catch(() => []),
      consignmentsApi.getAll().catch(() => []),
      surveyorsApi.getAll().catch(() => []),
      assignmentsApi.getAll().catch(() => []),
      visitsApi.getAll().catch(() => []),
      paymentsApi.getAll().catch(() => []),
      feedbackApi.getAll().catch(() => []),
    ]);

    const companies = (companiesData || []).map(c => ({
      id: c.id,
      name: c.name,
      contactPerson: c.contact_person || '',
      mobile: c.mobile || '',
      whatsapp: c.whatsapp || '',
      email: c.email || '',
      officeLocation: c.office_location || '',
      paymentTerms: c.payment_terms || '',
      defaultCharge: c.default_charge || '',
      notes: c.notes || '',
    }));

    const consignments = (consignmentsData || []).map(c => ({
      id: c.id,
      headSurveyorId: c.company_id,
      refId: c.ref_id || '',
      receivedDate: c.received_date || '',
      product: c.product || '',
      location: c.location || '',
      state: c.state || '',
      insuredName: c.insured_name || '',
      contactPerson: c.contact_person || '',
      contactNumber: c.contact_number || '',
      agreedCharge: c.agreed_charge || '',
      additionalCharges: c.additional_charges || [],
      status: c.status || 'New',
      remarks: c.remarks || '',
      custom: c.custom || '',
    }));

    const surveyors = (surveyorsData || []).map(s => ({
      id: s.id,
      name: s.name,
      mobile: s.mobile || '',
      whatsapp: s.whatsapp || '',
      city: s.city || '',
      state: s.state || '',
      address: s.address || '',
      bankDetails: s.bank_details || '',
      upiId: s.upi_id || '',
      perVisitCharge: s.per_visit_charge || '',
      travelCharge: s.travel_charge || '',
      experience: s.experience || '',
      availability: s.availability || '',
      notes: s.notes || '',
    }));

    const visitsByAssignment = {};
    (visitsData || []).forEach(v => {
      if (!visitsByAssignment[v.assignment_id]) visitsByAssignment[v.assignment_id] = [];
      visitsByAssignment[v.assignment_id].push({
        id: v.id,
        date: v.visit_date,
        note: v.notes || '',
      });
    });

    const assignments = (assignmentsData || []).map(a => ({
      id: a.id,
      consignmentId: a.consignment_id,
      surveyorId: a.surveyor_id,
      adHocName: a.ad_hoc_name || '',
      adHocMobile: a.ad_hoc_mobile || '',
      visits: visitsByAssignment[a.id] || [],
      payable: a.payable || 0,
      paid: a.paid || 0,
      advance: a.advance || 0,
      notes: a.notes || '',
      status: a.status || 'Assigned',
      lastPaymentMode: a.last_payment_mode || '',
      lastPaymentDate: a.last_payment_date || '',
      lastTxnId: a.last_txn_id || '',
    }));

    const hsPayments = (paymentsData || []).map(p => ({
      id: p.id,
      headSurveyorId: p.head_surveyor_id,
      consignmentId: p.consignment_id,
      amount: p.amount,
      date: p.date,
      mode: p.mode,
      txnId: p.txn_id || '',
      notes: p.notes || '',
    }));

    const feedback = (feedbackData || []).map(f => ({
      id: f.id,
      type: f.type || 'Suggestion',
      message: f.message,
      date: f.created_at?.slice(0, 10),
    }));

    if (companies.length === 0 && consignments.length === 0 && surveyors.length === 0) {
      const offline = getOfflineStore();
      if (offline.consignments.length > 0 || offline.headSurveyors.length > 0) {
        return offline;
      }
    }

    const result = {
      headSurveyors: companies,
      consignments,
      surveyors,
      assignments,
      hsPayments,
      feedback,
    };
    saveOfflineStore(result);
    return result;
  } catch (err) {
    console.warn('Backend API offline or unreachable, serving local demo store:', err);
    return getOfflineStore();
  }
}

// -------------------------------------------------------------
// Mutators: Companies
// -------------------------------------------------------------
export async function saveCompany(company) {
  const payload = {
    name: company.name,
    contact_person: company.contactPerson || null,
    mobile: company.mobile || null,
    whatsapp: company.whatsapp || null,
    email: company.email || null,
    office_location: company.officeLocation || null,
    payment_terms: company.paymentTerms || null,
    default_charge: Number(company.defaultCharge) || 0,
    notes: company.notes || null,
  };

  if (company.id) {
    return await companiesApi.update(company.id, payload);
  }
  return await companiesApi.create(payload);
}

// -------------------------------------------------------------
// Mutators: Consignments
// -------------------------------------------------------------
export async function saveConsignment(consignment) {
  const payload = {
    company_id: consignment.headSurveyorId || null,
    ref_id: consignment.refId || null,
    received_date: consignment.receivedDate || new Date().toISOString().slice(0, 10),
    product: consignment.product || null,
    location: consignment.location || null,
    state: consignment.state || null,
    insured_name: consignment.insuredName || null,
    contact_person: consignment.contactPerson || null,
    contact_number: consignment.contactNumber || null,
    agreed_charge: Number(consignment.agreedCharge) || 0,
    additional_charges: consignment.additionalCharges || [],
    status: consignment.status || 'New',
    remarks: consignment.remarks || null,
    custom: consignment.custom || null,
  };

  if (consignment.id) {
    return await consignmentsApi.update(consignment.id, payload);
  }
  return await consignmentsApi.create(payload);
}

// -------------------------------------------------------------
// Mutators: Surveyors
// -------------------------------------------------------------
export async function saveSurveyor(surveyor) {
  const payload = {
    name: surveyor.name,
    mobile: surveyor.mobile || null,
    whatsapp: surveyor.whatsapp || null,
    city: surveyor.city || null,
    state: surveyor.state || null,
    address: surveyor.address || null,
    bank_details: surveyor.bankDetails || null,
    upi_id: surveyor.upiId || null,
    per_visit_charge: Number(surveyor.perVisitCharge) || 0,
    travel_charge: Number(surveyor.travelCharge) || 0,
    experience: surveyor.experience || null,
    availability: surveyor.availability || null,
    notes: surveyor.notes || null,
  };

  if (surveyor.id) {
    return await surveyorsApi.update(surveyor.id, payload);
  }
  return await surveyorsApi.create(payload);
}

// -------------------------------------------------------------
// Mutators: Assignments & Visits
// -------------------------------------------------------------
export async function saveAssignment(assignment) {
  const payload = {
    consignment_id: assignment.consignmentId,
    surveyor_id: assignment.surveyorId || null,
    ad_hoc_name: assignment.adHocName || null,
    ad_hoc_mobile: assignment.adHocMobile || null,
    status: assignment.status || 'Assigned',
    payable: Number(assignment.payable) || 0,
    paid: Number(assignment.paid) || 0,
    advance: Number(assignment.advance) || 0,
    notes: assignment.notes || null,
    last_payment_mode: assignment.lastPaymentMode || null,
    last_payment_date: assignment.lastPaymentDate || null,
    last_txn_id: assignment.lastTxnId || null,
    visits: assignment.visits || [],
  };

  if (assignment.id) {
    return await assignmentsApi.update(assignment.id, payload);
  }
  return await assignmentsApi.create(payload);
}

export async function deleteAssignment(assignmentId) {
  return await assignmentsApi.delete(assignmentId);
}

// -------------------------------------------------------------
// Mutators: Payments
// -------------------------------------------------------------
export async function savePayment(payment) {
  const payload = {
    consignment_id: payment.consignmentId || null,
    head_surveyor_id: payment.headSurveyorId || null,
    amount: Number(payment.amount) || 0,
    date: payment.date || new Date().toISOString().slice(0, 10),
    mode: payment.mode || 'UPI',
    txn_id: payment.txnId || null,
    notes: payment.notes || null,
  };

  if (payment.id) {
    return await paymentsApi.update(payment.id, payload);
  }
  return await paymentsApi.create(payload);
}

// -------------------------------------------------------------
// Mutators: Feedback
// -------------------------------------------------------------
export async function saveFeedback(feedback) {
  const payload = {
    type: feedback.type || 'Suggestion',
    message: feedback.message,
  };

  return await feedbackApi.create(payload);
}
