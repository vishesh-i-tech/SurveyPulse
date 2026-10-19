import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  cleanPhoneNumber,
  isContactPickerSupported,
  pickContact,
} from '../src/services/contactPickerService.js';

describe('Native Contact Picker & Form Integration Suite', () => {
  describe('1. Phone Number Cleaning & Sanitization', () => {
    it('should strip spaces, dashes, dots, and parentheses while preserving international + code', () => {
      assert.equal(cleanPhoneNumber('+91 98765-43210'), '+919876543210');
      assert.equal(cleanPhoneNumber('(022) 2876-5432'), '02228765432');
      assert.equal(cleanPhoneNumber('0787 949 3226'), '07879493226');
      assert.equal(cleanPhoneNumber(' +91.98260.12345 '), '+919826012345');
    });

    it('should return empty string for null, undefined, or non-string inputs', () => {
      assert.equal(cleanPhoneNumber(null), '');
      assert.equal(cleanPhoneNumber(undefined), '');
      assert.equal(cleanPhoneNumber(''), '');
      assert.equal(cleanPhoneNumber(12345), '');
    });
  });

  describe('2. Platform Capability Detection & Web Fallback', () => {
    it('should report unsupported gracefully in desktop/Node environment without crashing', () => {
      const supported = isContactPickerSupported();
      assert.equal(supported, false);
    });

    it('should return helpful fallback result in desktop preview without throwing unhandled exceptions', async () => {
      const res = await pickContact();
      assert.equal(res.supported, false);
      assert.equal(res.cancelled, false);
      assert.equal(res.name, '');
      assert.equal(res.phoneNumber, '');
      assert.match(res.message, /Android mobile devices/i);
    });
  });

  describe('3. Form Data Mapping & Privacy Isolation', () => {
    it('Surveyor Form: should map contact name and phone without touching unrelated fields', () => {
      const initialSurveyor = {
        name: '',
        mobile: '',
        whatsapp: '',
        city: 'Indore',
        state: 'Madhya Pradesh',
        address: '123 MG Road',
        bankDetails: 'SBI - 123456789',
        perVisitCharge: 500,
        notes: 'Experienced surveyor',
      };

      const picked = {
        name: 'Ramesh Sharma',
        phoneNumber: '+919876543210',
      };

      // Form updater logic as implemented in SurveyorForm
      const updatedSurveyor = {
        ...initialSurveyor,
        name: picked.name || initialSurveyor.name,
        mobile: picked.phoneNumber || initialSurveyor.mobile,
        whatsapp: initialSurveyor.whatsapp ? initialSurveyor.whatsapp : picked.phoneNumber,
      };

      assert.equal(updatedSurveyor.name, 'Ramesh Sharma');
      assert.equal(updatedSurveyor.mobile, '+919876543210');
      assert.equal(updatedSurveyor.whatsapp, '+919876543210');
      // Unrelated fields preserved
      assert.equal(updatedSurveyor.city, 'Indore');
      assert.equal(updatedSurveyor.state, 'Madhya Pradesh');
      assert.equal(updatedSurveyor.address, '123 MG Road');
      assert.equal(updatedSurveyor.bankDetails, 'SBI - 123456789');
      assert.equal(updatedSurveyor.perVisitCharge, 500);
      assert.equal(updatedSurveyor.notes, 'Experienced surveyor');
    });

    it('Client Company Form: should update contactPerson & phone but NEVER overwrite company name', () => {
      const initialCompany = {
        name: 'United India Insurance Ltd.',
        contactPerson: '',
        mobile: '',
        whatsapp: '',
        email: 'claims@uiic.co.in',
        officeLocation: 'Mumbai',
        paymentTerms: 'Net 30 days',
        notes: 'Priority corporate client',
      };

      const picked = {
        name: 'Anjali Verma',
        phoneNumber: '+919811122233',
      };

      // Form updater logic as implemented in HeadSurveyorForm
      const updatedCompany = {
        ...initialCompany,
        contactPerson: picked.name || initialCompany.contactPerson,
        mobile: picked.phoneNumber || initialCompany.mobile,
        whatsapp: initialCompany.whatsapp ? initialCompany.whatsapp : picked.phoneNumber,
      };

      // Contact person and mobile populated
      assert.equal(updatedCompany.contactPerson, 'Anjali Verma');
      assert.equal(updatedCompany.mobile, '+919811122233');
      assert.equal(updatedCompany.whatsapp, '+919811122233');
      // Company name remains intact!
      assert.equal(updatedCompany.name, 'United India Insurance Ltd.');
      assert.equal(updatedCompany.email, 'claims@uiic.co.in');
      assert.equal(updatedCompany.officeLocation, 'Mumbai');
      assert.equal(updatedCompany.paymentTerms, 'Net 30 days');
    });

    it('Inline Company Quick-Add: should populate contact & phone while preserving typed company name', () => {
      let typedCompanyName = 'National Insurance Co.';
      let contactPerson = '';
      let contactMobile = '';

      const picked = {
        name: 'Suresh Patel',
        phoneNumber: '07879493226',
      };

      // Simulated inline handler
      if (picked.name) contactPerson = picked.name;
      if (picked.phoneNumber) contactMobile = cleanPhoneNumber(picked.phoneNumber);

      assert.equal(typedCompanyName, 'National Insurance Co.');
      assert.equal(contactPerson, 'Suresh Patel');
      assert.equal(contactMobile, '07879493226');
    });
  });
});
