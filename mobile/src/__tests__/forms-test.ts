import type { StudentProfile } from '@/contract/domain';
import {
  canSignIn, newRoom, newStudent, propertyForm, stepErrors, stepWithError, studentForm, toPropertyInput, toStudentInput, toStudentPatch,
  validatePayout, validateProperty, validateRooms, validateStaff, validateStudent, validateStudentEdit, type StudentForm,
} from '@/lib/forms';
import { payoutForm } from '@/lib/payouts';

const student: StudentForm = {
  ...newStudent('2026-11-20'), name: 'Asha Rao', email: 'asha@example.com', phone: '9876543210', dob: '2006-05-14', studentCode: 'mrk0001',
  college: 'City College', course: 'B.Com', guardianName: 'Ravi Rao', guardianPhone: '9876543211', emergencyName: 'Ravi Rao', emergencyPhone: '9876543211',
  address: '12 Lake Road, Lucknow', monthlyRent: '9000',
};

test('a complete admission passes and is sent as numbers, without empty extras', () => {
  expect(validateStudent(student)).toEqual({});
  const input = toStudentInput(student, true);
  expect(input).toMatchObject({ year: 1, monthlyRent: 9000, studentCode: 'MRK0001', sendInvite: true });
  expect(input.bedId).toBeUndefined();
  expect(input.deposit).toBeUndefined();
});

test('errors belong to a step, and the first step with one is opened', () => {
  const errors = validateStudent({ ...student, guardianPhone: '12', monthlyRent: '0' });
  expect(Object.keys(errors).sort()).toEqual(['guardianPhone', 'monthlyRent']);
  expect(stepErrors(0, errors)).toEqual({});
  expect(Object.keys(stepErrors(1, errors))).toEqual(['guardianPhone']);
  expect(stepWithError(errors)).toBe(1);
  expect(stepWithError({ deposit: 'x' })).toBe(2);
});

describe('editing a resident', () => {
  // An older record with gaps the admission form would refuse today.
  const saved = { ...toStudentInput(student, false), id: 's1', propertyId: 'p1', status: 'active', bedId: 'b1', address: '', guardianName: '' } as StudentProfile;
  test('only what changed is checked and sent', () => {
    const f = { ...studentForm(saved), phone: '9000000001', monthlyRent: '9500' };
    expect(validateStudentEdit(f, saved)).toEqual({});
    expect(toStudentPatch(f, saved)).toEqual({ phone: '9000000001', monthlyRent: 9500 });
  });
  test('a changed field still has to be right', () => {
    expect(Object.keys(validateStudentEdit({ ...studentForm(saved), phone: '12' }, saved))).toEqual(['phone']);
  });
  test('nothing changed sends nothing', () => expect(toStudentPatch(studentForm(saved), saved)).toEqual({}));
});

test('room errors are keyed like the API’s, and a repeated number is caught', () => {
  const a = { ...newRoom(), number: '101' };
  expect(validateRooms([a, { ...newRoom(a), number: '102' }])).toEqual({});
  expect(validateRooms([a, { ...a }])).toHaveProperty(['rooms.1.number']);
  expect(validateRooms([{ ...a, rent: '10' }])).toHaveProperty(['rooms.0.rent']);
  expect(newRoom(a)).toEqual({ ...a, number: '' });
});

test('a new property needs its details; the code is upper-cased', () => {
  expect(Object.keys(validateProperty(propertyForm()))).toEqual(expect.arrayContaining(['name', 'code', 'locality', 'city', 'address']));
  expect(validateProperty({ ...propertyForm(), code: 'CROWN' })).toHaveProperty('code');
  expect(validateProperty({ ...propertyForm(), code: 'CROWN' }, 'CROWN')).not.toHaveProperty('code');
  expect(toPropertyInput({ ...propertyForm(), code: 'crn' }).code).toBe('CRN');
});

test('an invitation needs an email and a property', () => {
  const base = { name: 'Meera', role: 'manager' as const, phone: '9876543210', email: '', shift: 'general' as const, sendInvite: false };
  expect(validateStaff(base)).toEqual({});
  expect(Object.keys(validateStaff({ ...base, sendInvite: true })).sort()).toEqual(['email', 'propertyId']);
  expect(canSignIn('manager')).toBe(true);
  expect(canSignIn('cook')).toBe(false);
});

test('a payout account needs matching account numbers and accepted terms', () => {
  const f = {
    ...payoutForm(), label: 'Main', legalName: 'Asha Rao', contactName: 'Asha Rao', email: 'a@example.com', phone: '9876543210', pan: 'ABCPE1234F', acceptTerms: true,
    address: { street: '12 Lake Road, Hazratganj', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001' }, bank: { holderName: 'Asha Rao', accountNumber: '123456789', ifsc: 'HDFC0001234' },
  };
  expect(validatePayout(f, '123456789')).toEqual({});
  expect(Object.keys(validatePayout({ ...f, acceptTerms: false }, '1')).sort()).toEqual(['acceptTerms', 'confirmAccountNumber']);
  expect(validatePayout({ ...f, businessType: 'private_limited' }, '123456789')).toHaveProperty('gstin');
});
