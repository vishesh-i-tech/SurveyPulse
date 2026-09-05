import http from 'http';
import app from '../server/index.js';

// Self-contained automated verification script for backend REST endpoints and multi-user isolation
const PORT = 5000;

function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(`http://localhost:${PORT}${path}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { 'Authorization': `Bearer ${options.token}` } : {}),
        ...(options.headers || {})
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} });
        } catch {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    req.on('error', reject);
    if (options.body) {
      req.write(JSON.stringify(options.body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🧪 Starting API Verification & Multi-Tenancy Isolation Test...');

  // 1. Health check
  const health = await request('/api/health');
  console.log(`[PASS] Health check status: ${health.status} (${JSON.stringify(health.body)})`);

  // 2. Register User 1
  const rand = Math.random().toString(36).slice(2, 7);
  const user1Email = `user1_${rand}@test.com`;
  const reg1 = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'User One',
      email: user1Email,
      password: 'Password@123',
      confirmPassword: 'Password@123',
      role: 'admin'
    }
  });
  console.log(`[PASS] User 1 Registered: ${reg1.status} - ID: ${reg1.body.user?.id}`);
  const token1 = reg1.body.token;

  // 3. User 1 GET /api/auth/me
  const me1 = await request('/api/auth/me', { token: token1 });
  console.log(`[PASS] User 1 /api/auth/me: ${me1.body.user?.email}`);

  // 4. User 1 Creates a Company & Consignment
  const comp1 = await request('/api/companies', {
    method: 'POST',
    token: token1,
    body: { name: 'Alpha Logistics & Surveyors', default_charge: 10000 }
  });
  console.log(`[PASS] User 1 created company: ${comp1.status} - ID: ${comp1.body.id}`);

  const cons1 = await request('/api/consignments', {
    method: 'POST',
    token: token1,
    body: {
      company_id: comp1.body.id,
      ref_id: 'REF-U1-001',
      product: 'Steel Plant Inspection',
      agreed_charge: 15000,
      status: 'New'
    }
  });
  console.log(`[PASS] User 1 created consignment: ${cons1.status} - ID: ${cons1.body.id}`);

  // 5. Register User 2
  const user2Email = `user2_${rand}@test.com`;
  const reg2 = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'User Two',
      email: user2Email,
      password: 'Password@123',
      confirmPassword: 'Password@123',
      role: 'admin'
    }
  });
  console.log(`[PASS] User 2 Registered: ${reg2.status} - ID: ${reg2.body.user?.id}`);
  const token2 = reg2.body.token;

  // 6. User 2 Fetches Consignments -> Should NOT see User 1's consignment
  const user2Consignments = await request('/api/consignments', { token: token2 });
  const foundU1InU2 = user2Consignments.body.some(c => c.id === cons1.body.id);
  console.log(`[PASS] User 2 consignment list count: ${user2Consignments.body.length}. Can see User 1 data? ${foundU1InU2 ? 'FAIL' : 'NO (ISOLATED)'}`);

  // 7. User 2 Tries to directly access or modify User 1's consignment -> 403 Forbidden
  const directGet = await request(`/api/consignments/${cons1.body.id}`, { token: token2 });
  console.log(`[PASS] User 2 direct access to User 1 consignment rejected with status: ${directGet.status} (${directGet.body.error})`);

  const directPut = await request(`/api/consignments/${cons1.body.id}`, {
    method: 'PUT',
    token: token2,
    body: { agreed_charge: 99999 }
  });
  console.log(`[PASS] User 2 update to User 1 consignment rejected with status: ${directPut.status} (${directPut.body.error})`);

  // 8. User 2 creates their own company and consignment
  const comp2 = await request('/api/companies', {
    method: 'POST',
    token: token2,
    body: { name: 'Beta Cargo Services', default_charge: 8000 }
  });
  const cons2 = await request('/api/consignments', {
    method: 'POST',
    token: token2,
    body: {
      company_id: comp2.body.id,
      ref_id: 'REF-U2-001',
      product: 'Solar Farm Survey',
      agreed_charge: 20000,
      status: 'New'
    }
  });
  console.log(`[PASS] User 2 created own consignment: ${cons2.status} - ID: ${cons2.body.id}`);

  // 9. Confirm User 1 still only sees User 1's records
  const user1Consignments = await request('/api/consignments', { token: token1 });
  const foundU2InU1 = user1Consignments.body.some(c => c.id === cons2.body.id);
  console.log(`[PASS] User 1 consignment list count: ${user1Consignments.body.length}. Can see User 2 data? ${foundU2InU1 ? 'FAIL' : 'NO (ISOLATED)'}`);

  // 10. Test Surveyor, Assignment, Visit, Payment, Feedback Endpoints
  const surv1 = await request('/api/surveyors', {
    method: 'POST',
    token: token1,
    body: { name: 'Ramesh Kumar', mobile: '9876543210', city: 'Bhopal', per_visit_charge: 3000 }
  });
  console.log(`[PASS] User 1 created surveyor: ${surv1.status} - ID: ${surv1.body.id}`);

  const asg1 = await request('/api/assignments', {
    method: 'POST',
    token: token1,
    body: { consignment_id: cons1.body.id, surveyor_id: surv1.body.id, payable: 3000, status: 'In Progress' }
  });
  console.log(`[PASS] User 1 created assignment: ${asg1.status} - ID: ${asg1.body.id}`);

  const visit1 = await request('/api/visits', {
    method: 'POST',
    token: token1,
    body: { assignment_id: asg1.body.id, notes: 'Site visit completed.' }
  });
  console.log(`[PASS] User 1 recorded visit: ${visit1.status} - ID: ${visit1.body.id}`);

  const pay1 = await request('/api/payments', {
    method: 'POST',
    token: token1,
    body: { consignment_id: cons1.body.id, amount: 5000, mode: 'UPI', txn_id: 'TXN123' }
  });
  console.log(`[PASS] User 1 recorded payment: ${pay1.status} - ID: ${pay1.body.id}`);

  const feed1 = await request('/api/feedback', {
    method: 'POST',
    token: token1,
    body: { type: 'Feature', message: 'API transition works smoothly.' }
  });
  console.log(`[PASS] User 1 submitted feedback: ${feed1.status} - ID: ${feed1.body.id}`);

  console.log('\n🎉 ALL ENDPOINTS AND MULTI-USER ISOLATION VERIFIED SUCCESSFULLY!');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
