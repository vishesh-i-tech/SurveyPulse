import {
  companiesApi,
  consignmentsApi,
  surveyorsApi,
  assignmentsApi,
  paymentsApi,
  visitsApi,
  feedbackApi,
} from './apiClient';
import {
  getCachedUserData,
  setCachedUserData,
} from './offlineStorage';
import {
  executeWithOfflineSupport,
} from './syncManager';

/**
 * Fetch all survey app data for the currently logged-in user via Backend REST API
 * Automatically caches fetched data and falls back to cached data when offline.
 */
export async function fetchAllUserData(userId = 'default_user') {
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
      companiesApi.getAll().catch(() => null),
      consignmentsApi.getAll().catch(() => null),
      surveyorsApi.getAll().catch(() => null),
      assignmentsApi.getAll().catch(() => null),
      visitsApi.getAll().catch(() => null),
      paymentsApi.getAll().catch(() => null),
      feedbackApi.getAll().catch(() => null),
    ]);

    // If all failed / null (e.g. offline), fall back directly to cached data
    if (
      companiesData === null &&
      consignmentsData === null &&
      surveyorsData === null &&
      assignmentsData === null
    ) {
      const cached = await getCachedUserData(userId);
      if (cached) return cached;
    }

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

    const formattedData = {
      headSurveyors: companies,
      consignments,
      surveyors,
      assignments,
      hsPayments,
      feedback,
    };

    // Cache the latest server response for offline access
    await setCachedUserData(userId, formattedData);
    return formattedData;
  } catch (err) {
    console.error('Error fetching data from API backend, loading cached data:', err);
    const cached = await getCachedUserData(userId);
    if (cached) return cached;

    return {
      headSurveyors: [],
      consignments: [],
      surveyors: [],
      assignments: [],
      hsPayments: [],
      feedback: [],
    };
  }
}

// -------------------------------------------------------------
// Mutators: Companies
// -------------------------------------------------------------
export async function saveCompany(company, userId = 'default_user') {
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

  return await executeWithOfflineSupport({
    actionType: 'saveCompany',
    apiCall: () => (company.id ? companiesApi.update(company.id, payload) : companiesApi.create(payload)),
    payload,
    entityId: company.id,
    userId,
  });
}

// -------------------------------------------------------------
// Mutators: Consignments
// -------------------------------------------------------------
export async function saveConsignment(consignment, userId = 'default_user') {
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

  return await executeWithOfflineSupport({
    actionType: 'saveConsignment',
    apiCall: () => (consignment.id ? consignmentsApi.update(consignment.id, payload) : consignmentsApi.create(payload)),
    payload,
    entityId: consignment.id,
    userId,
  });
}

// -------------------------------------------------------------
// Mutators: Surveyors
// -------------------------------------------------------------
export async function saveSurveyor(surveyor, userId = 'default_user') {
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

  return await executeWithOfflineSupport({
    actionType: 'saveSurveyor',
    apiCall: () => (surveyor.id ? surveyorsApi.update(surveyor.id, payload) : surveyorsApi.create(payload)),
    payload,
    entityId: surveyor.id,
    userId,
  });
}

// -------------------------------------------------------------
// Mutators: Assignments & Visits
// -------------------------------------------------------------
export async function saveAssignment(assignment, userId = 'default_user') {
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

  return await executeWithOfflineSupport({
    actionType: 'saveAssignment',
    apiCall: () => (assignment.id ? assignmentsApi.update(assignment.id, payload) : assignmentsApi.create(payload)),
    payload,
    entityId: assignment.id,
    userId,
  });
}

export async function deleteAssignment(assignmentId, userId = 'default_user') {
  return await executeWithOfflineSupport({
    actionType: 'deleteAssignment',
    apiCall: () => assignmentsApi.delete(assignmentId),
    payload: {},
    entityId: assignmentId,
    userId,
    isDelete: true,
  });
}

// -------------------------------------------------------------
// Mutators: Payments
// -------------------------------------------------------------
export async function savePayment(payment, userId = 'default_user') {
  const payload = {
    consignment_id: payment.consignmentId || null,
    head_surveyor_id: payment.headSurveyorId || null,
    amount: Number(payment.amount) || 0,
    date: payment.date || new Date().toISOString().slice(0, 10),
    mode: payment.mode || 'UPI',
    txn_id: payment.txnId || null,
    notes: payment.notes || null,
  };

  return await executeWithOfflineSupport({
    actionType: 'savePayment',
    apiCall: () => (payment.id ? paymentsApi.update(payment.id, payload) : paymentsApi.create(payload)),
    payload,
    entityId: payment.id,
    userId,
  });
}

// -------------------------------------------------------------
// Mutators: Feedback
// -------------------------------------------------------------
export async function saveFeedback(feedback, userId = 'default_user') {
  const payload = {
    type: feedback.type || 'Suggestion',
    message: feedback.message,
  };

  return await executeWithOfflineSupport({
    actionType: 'saveFeedback',
    apiCall: () => feedbackApi.create(payload),
    payload,
    entityId: feedback.id,
    userId,
  });
}
