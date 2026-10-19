import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  loadAppData,
  saveAppData,
  saveConsignment,
  clearMemoryStore,
} from '../src/services/localDb.js';

describe('Job Quick-Complete Action Regression Suite', () => {
  beforeEach(async () => {
    clearMemoryStore();
    // Initialize clean test state with sample consignments
    await saveAppData({
      headSurveyors: [{ id: 'comp_1', name: 'RCS Insurance' }],
      surveyors: [{ id: 'srv_1', name: 'Rajesh Sharma' }],
      consignments: [
        {
          id: 'job_101',
          refId: 'REF-2026-001',
          headSurveyorId: 'comp_1',
          status: 'New',
          agreedCharge: 5000,
          location: 'Delhi',
          receivedDate: '2026-10-18',
        },
        {
          id: 'job_102',
          refId: 'REF-2026-002',
          headSurveyorId: 'comp_1',
          status: 'In Progress',
          agreedCharge: 7500,
          location: 'Noida',
          receivedDate: '2026-10-18',
        },
        {
          id: 'job_103',
          refId: 'REF-2026-003',
          headSurveyorId: 'comp_1',
          status: 'Completed',
          agreedCharge: 12000,
          location: 'Gurugram',
          receivedDate: '2026-10-17',
        },
      ],
      assignments: [],
      hsPayments: [],
      feedback: [],
      attachments: [],
    });
  });

  it('1. Quick-complete: should immediately update job status to Completed in local database', async () => {
    const dataBefore = await loadAppData();
    const targetJob = dataBefore.consignments.find((c) => c.id === 'job_101');
    assert.equal(targetJob.status, 'New');

    // Simulate quick-complete
    await saveConsignment({ ...targetJob, status: 'Completed' });

    const dataAfter = await loadAppData();
    const updatedJob = dataAfter.consignments.find((c) => c.id === 'job_101');
    assert.equal(updatedJob.status, 'Completed');
    assert.equal(updatedJob.refId, 'REF-2026-001');
    assert.equal(updatedJob.agreedCharge, 5000);
    assert.equal(updatedJob.headSurveyorId, 'comp_1');
  });

  it('2. Dependent calculations: should increment completedJobs and update completion rate', async () => {
    const dataBefore = await loadAppData();
    const totalBefore = dataBefore.consignments.length;
    const completedBefore = dataBefore.consignments.filter(
      (c) => c.status === 'Completed' || c.status === 'Closed'
    ).length;
    assert.equal(totalBefore, 3);
    assert.equal(completedBefore, 1);

    // Complete job_102
    const targetJob = dataBefore.consignments.find((c) => c.id === 'job_102');
    await saveConsignment({ ...targetJob, status: 'Completed' });

    const dataAfter = await loadAppData();
    const completedAfter = dataAfter.consignments.filter(
      (c) => c.status === 'Completed' || c.status === 'Closed'
    ).length;
    const activeAfter = dataAfter.consignments.filter(
      (c) => c.status !== 'Closed' && c.status !== 'Completed'
    ).length;

    assert.equal(completedAfter, 2);
    assert.equal(activeAfter, 1); // Only job_101 remains active
    const completionRate = Math.round((completedAfter / totalBefore) * 100);
    assert.equal(completionRate, 67);
  });

  it('3. Reopening: should allow completed job to be reopened to another status via dropdown workflow', async () => {
    const data = await loadAppData();
    const completedJob = data.consignments.find((c) => c.id === 'job_103');
    assert.equal(completedJob.status, 'Completed');

    // Reopen to In Progress
    await saveConsignment({ ...completedJob, status: 'In Progress' });

    const dataAfter = await loadAppData();
    const reopenedJob = dataAfter.consignments.find((c) => c.id === 'job_103');
    assert.equal(reopenedJob.status, 'In Progress');
    assert.equal(reopenedJob.refId, 'REF-2026-003');
    assert.equal(reopenedJob.agreedCharge, 12000);
  });
});
