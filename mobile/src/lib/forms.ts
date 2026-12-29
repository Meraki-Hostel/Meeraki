import type { PayoutBusinessType, Property, RoomType, StudentProfile } from '@/contract/domain';
import type { PayoutAccountInput, PropertyInput, RoomInput, StaffInput, StudentInput } from '@/contract/interfaces';
import { isISODate, isIndianPhone } from '@/lib/format';

/**
 * Form rules shared with the web app, checked before a round trip. Keys match the
 * API's field names, so its own messages land under the same fields. An empty
 * object means the form is valid; the API still has the final word.
 */
export type Errors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmail = (s: string) => EMAIL.test(s.trim());
const whole = (s: string) => /^\d+$/.test(s.trim());
const PHONE = 'Enter a 10-digit Indian mobile number';

// ── Property ─────────────────────────────────────────────────────────────────
/** Numbers stay as typed text until the form is submitted. */
export type PropertyForm = Omit<PropertyInput, 'baseRent' | 'managerStaffId'> & { baseRent: string; managerStaffId: string };

export function propertyForm(p?: Property): PropertyForm {
  return {
    name: p?.name ?? '', code: p?.code ?? '', type: p?.type ?? 'coed', status: p?.status ?? 'onboarding',
    locality: p?.locality ?? '', city: p?.city ?? '', address: p?.address ?? '', pincode: p?.pincode ?? '', phone: p?.phone ?? '',
    baseRent: String(p?.baseRent ?? 9000), amenities: p?.amenities ?? ['Wi-Fi', 'Mess', 'CCTV'], managerStaffId: p?.managerStaffId ?? '',
  };
}

/** `savedCode`: some properties have a longer code from before the 3-letter rule; it may stay as it is. */
export function validateProperty(f: PropertyForm, savedCode?: string): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 3) e.name = 'Name must be at least 3 characters';
  if (!f.code.trim()) e.code = 'Add a short code, like CRN';
  else if (f.code.trim().length > 3 && f.code.trim() !== savedCode) e.code = 'At most 3 letters';
  if (!f.locality.trim()) e.locality = 'Locality is required';
  if (!f.city.trim()) e.city = 'City is required';
  if (!f.address.trim()) e.address = 'Address is required';
  if (!/^\d{6}$/.test(f.pincode.trim())) e.pincode = 'Enter a 6-digit pincode';
  if (!isIndianPhone(f.phone)) e.phone = PHONE;
  if (!whole(f.baseRent) || Number(f.baseRent) <= 0) e.baseRent = 'Enter the rent in whole rupees';
  return e;
}

export function toPropertyInput(f: PropertyForm): PropertyInput {
  return {
    name: f.name.trim(), code: f.code.trim().toUpperCase(), type: f.type, status: f.status, locality: f.locality.trim(), city: f.city.trim(),
    address: f.address.trim(), pincode: f.pincode.trim(), phone: f.phone.trim(), baseRent: Number(f.baseRent), amenities: f.amenities,
    managerStaffId: f.managerStaffId || undefined,
  };
}

// ── Rooms ────────────────────────────────────────────────────────────────────
export interface RoomForm { number: string; floor: string; type: RoomType; rent: string; ac: boolean; attachedBath: boolean }

export const newRoom = (previous?: RoomForm): RoomForm =>
  previous ? { ...previous, number: '' } : { number: '', floor: '1', type: 'double', rent: '9500', ac: false, attachedBath: false };

export function validateRoom(f: RoomForm): Errors {
  const e: Errors = {};
  if (!f.number.trim()) e.number = 'Room number is required';
  if (!whole(f.floor) || Number(f.floor) > 20) e.floor = 'Floor 0 to 20';
  if (!whole(f.rent) || Number(f.rent) < 1000) e.rent = 'At least ₹1,000';
  return e;
}

/** Errors for a list of new rooms, keyed `rooms.<index>.<field>` like the API's. */
export function validateRooms(list: RoomForm[]): Errors {
  const e: Errors = {};
  const seen = new Set<string>();
  list.forEach((f, i) => {
    for (const [k, v] of Object.entries(validateRoom(f))) e[`rooms.${i}.${k}`] = v;
    const n = f.number.trim().toLowerCase();
    if (n && seen.has(n)) e[`rooms.${i}.number`] = 'This number is already in the list';
    seen.add(n);
  });
  return e;
}

export const toRoomInput = (f: RoomForm): RoomInput => ({
  number: f.number.trim(), floor: Number(f.floor), type: f.type, rent: Number(f.rent), ac: f.ac, attachedBath: f.attachedBath,
});

// ── Residents ────────────────────────────────────────────────────────────────
export type StudentForm = Record<Exclude<keyof StudentInput, 'gender' | 'sendInvite'>, string> & { gender: StudentInput['gender'] };

export const newStudent = (today: string): StudentForm => ({
  name: '', email: '', phone: '', gender: 'male', dob: '', studentCode: '', college: '', course: '', year: '1', address: '', bloodGroup: 'O+',
  guardianName: '', guardianRelation: 'Father', guardianPhone: '', emergencyName: '', emergencyPhone: '',
  joinedOn: today, monthlyRent: '', bedId: '', deposit: '',
});

/** Which wizard step each field is on, so an error from the API opens the right one. */
const STEP_FIELDS: string[][] = [
  ['name', 'email', 'phone', 'gender', 'dob', 'studentCode', 'college', 'course', 'year', 'bloodGroup'],
  ['guardianName', 'guardianRelation', 'guardianPhone', 'emergencyName', 'emergencyPhone', 'address'],
  ['bedId', 'monthlyRent', 'joinedOn', 'deposit'],
];
export const STUDENT_STEPS = ['Personal', 'Guardian', 'Bed & rent', 'Review'] as const;

export function stepWithError(errors: Errors): number {
  const keys = Object.keys(errors);
  const step = STEP_FIELDS.findIndex((fields) => keys.some((k) => fields.includes(k)));
  return step === -1 ? STUDENT_STEPS.length - 1 : step;
}

export function validateStudent(f: StudentForm): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 3) e.name = 'Name must be at least 3 characters';
  if (!isEmail(f.email)) e.email = 'Enter a valid email';
  if (!isIndianPhone(f.phone)) e.phone = PHONE;
  if (!isISODate(f.dob)) e.dob = 'Enter a date like 2006-05-14';
  if (!f.studentCode.trim()) e.studentCode = 'Student ID is required';
  if (!f.college.trim()) e.college = 'College is required';
  if (!f.course.trim()) e.course = 'Course is required';
  if (!f.guardianName.trim()) e.guardianName = 'Guardian name is required';
  if (!isIndianPhone(f.guardianPhone)) e.guardianPhone = PHONE;
  if (!f.emergencyName.trim()) e.emergencyName = 'Emergency contact is required';
  if (!isIndianPhone(f.emergencyPhone)) e.emergencyPhone = PHONE;
  if (f.address.trim().length < 8) e.address = 'Enter the full home address';
  if (!whole(f.monthlyRent) || Number(f.monthlyRent) <= 0) e.monthlyRent = 'Enter the rent in whole rupees';
  if (!isISODate(f.joinedOn)) e.joinedOn = 'Enter a date like 2026-11-20';
  if (f.deposit.trim() && !whole(f.deposit)) e.deposit = 'Enter whole rupees, or leave it empty';
  return e;
}

/** Only the errors that belong to one wizard step. */
export const stepErrors = (step: number, errors: Errors): Errors =>
  Object.fromEntries(Object.entries(errors).filter(([k]) => STEP_FIELDS[step]?.includes(k)));

export function toStudentInput(f: StudentForm, sendInvite: boolean): StudentInput {
  return {
    name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), gender: f.gender, dob: f.dob, studentCode: f.studentCode.trim().toUpperCase(),
    college: f.college.trim(), course: f.course.trim(), year: Number(f.year), address: f.address.trim(), bloodGroup: f.bloodGroup,
    guardianName: f.guardianName.trim(), guardianRelation: f.guardianRelation, guardianPhone: f.guardianPhone.trim(),
    emergencyName: f.emergencyName.trim(), emergencyPhone: f.emergencyPhone.trim(),
    joinedOn: f.joinedOn, monthlyRent: Number(f.monthlyRent), bedId: f.bedId || undefined, deposit: Number(f.deposit) || undefined, sendInvite,
  };
}

/** What is on record, as form text. Some older records have empty fields. */
export const studentForm = (s: StudentProfile): StudentForm => ({
  name: s.name, email: s.email, phone: s.phone, gender: s.gender, dob: s.dob ?? '', studentCode: s.studentCode, college: s.college, course: s.course,
  year: String(s.year), address: s.address, bloodGroup: s.bloodGroup, guardianName: s.guardianName, guardianRelation: s.guardianRelation,
  guardianPhone: s.guardianPhone, emergencyName: s.emergencyName, emergencyPhone: s.emergencyPhone, joinedOn: s.joinedOn,
  monthlyRent: String(s.monthlyRent), bedId: s.bedId ?? '', deposit: '',
});

const changedKeys = (f: StudentForm, s: StudentProfile): string[] => {
  const before = studentForm(s);
  return (Object.keys(before) as (keyof StudentForm)[]).filter((k) => f[k].trim() !== before[k].trim());
};

/** Only what was changed is checked, so an old gap in the record does not block fixing a phone number. */
export function validateStudentEdit(f: StudentForm, s: StudentProfile): Errors {
  const changed = changedKeys(f, s);
  return Object.fromEntries(Object.entries(validateStudent(f)).filter(([k]) => changed.includes(k)));
}

/** Only what was changed is sent. Beds and deposits have their own screens. */
export function toStudentPatch(f: StudentForm, s: StudentProfile): Partial<StudentInput> {
  const { bedId: _bed, deposit: _deposit, sendInvite: _invite, ...all } = toStudentInput(f, false);
  void _bed; void _deposit; void _invite;
  const changed = changedKeys(f, s);
  return Object.fromEntries(Object.entries(all).filter(([k]) => changed.includes(k)));
}

// ── Staff ────────────────────────────────────────────────────────────────────
/** Only these roles can sign in to the app. */
export const canSignIn = (role: StaffInput['role']) => role === 'manager' || role === 'warden' || role === 'accountant';

export function validateStaff(f: StaffInput): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  if (!isIndianPhone(f.phone)) e.phone = PHONE;
  if (f.email.trim() && !isEmail(f.email)) e.email = 'Enter a valid email';
  if (f.sendInvite) {
    if (!f.email.trim()) e.email = 'An email is needed to send the invitation';
    if (!f.propertyId) e.propertyId = 'Assign a property to give this person an app account';
  }
  return e;
}

// ── Payout accounts ──────────────────────────────────────────────────────────
export const isPersonal = (t: PayoutBusinessType) => t === 'individual' || t === 'proprietorship';
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function validatePayout(f: PayoutAccountInput, confirmAccountNumber: string): Errors {
  const e: Errors = {};
  if (!f.label.trim()) e.label = 'Name this account';
  if (f.legalName.trim().length < 4) e.legalName = 'Enter the full legal name';
  if (f.contactName.trim().length < 4) e.contactName = "Enter the contact person's full name (at least 4 characters)";
  if (!isEmail(f.email)) e.email = 'Enter a valid email';
  if (!isIndianPhone(f.phone)) e.phone = 'Enter a 10-digit mobile number';
  if (!PAN.test(f.pan)) e.pan = 'Enter a valid PAN, like ABCDE1234F';
  else if (f.businessType === 'individual' && f.pan[3] !== 'P') e.pan = 'For an individual, enter your personal PAN';
  if (f.businessType !== 'individual') {
    if (f.gstin && !GSTIN.test(f.gstin)) e.gstin = 'Enter a valid GSTIN';
    else if (!f.gstin && !isPersonal(f.businessType)) e.gstin = 'GSTIN is required for this business type';
  }
  if (f.address.street.trim().length < 10) e['address.street'] = 'Enter the full street address (at least 10 characters)';
  if (f.address.city.trim().length < 2) e['address.city'] = 'City is required';
  if (f.address.state.trim().length < 2) e['address.state'] = 'State is required';
  if (!/^\d{6}$/.test(f.address.pincode.trim())) e['address.pincode'] = 'Enter a 6-digit pincode';
  if (f.bank.holderName.trim().length < 2) e['bank.holderName'] = 'Account holder name is required';
  if (!/^\d{5,20}$/.test(f.bank.accountNumber)) e['bank.accountNumber'] = 'Enter the account number (digits only)';
  else if (f.bank.accountNumber !== confirmAccountNumber) e.confirmAccountNumber = 'The account numbers do not match';
  if (!IFSC.test(f.bank.ifsc)) e['bank.ifsc'] = 'Enter a valid IFSC, like HDFC0001234';
  if (!f.acceptTerms) e.acceptTerms = "Accept the payment provider's terms to continue";
  return e;
}
