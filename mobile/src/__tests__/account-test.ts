import type { ComplaintView } from '@/contract/interfaces';
import { passwordScore, tokenFrom, validateNewPassword } from '@/lib/authLinks';
import { closedMessage } from '@/lib/closure';
import { buildMyData, type MyDataSources } from '@/lib/myData';

test('a token is read from a whole link or a bare code', () => {
  expect(tokenFrom(' https://app.example/invite/accept?token=ab%2Bc ')).toBe('ab+c');
  expect(tokenFrom('https://app.example/reset-password?x=1&token=abc#top')).toBe('abc');
  expect(tokenFrom(' abc ')).toBe('abc');
});

test('new passwords: length, strength and a matching repeat', () => {
  expect(validateNewPassword('short', 'short')).toHaveProperty('password');
  expect(validateNewPassword('abcdefgh', 'abcdefgh')).toHaveProperty('password');
  expect(validateNewPassword('abcdefg1', 'abcdefg2')).toHaveProperty('confirm');
  expect(validateNewPassword('abcdefg1', 'abcdefg1')).toEqual({});
  expect(passwordScore('Abcdefg1!')).toBe(4);
});

test('closing an account says so when files are left', () => {
  expect(closedMessage({ filesLeft: 0 } as Parameters<typeof closedMessage>[0])).toMatch(/closed/);
  expect(closedMessage({ filesLeft: 1 } as Parameters<typeof closedMessage>[0])).toMatch(/1 file couldn't/);
});

test('the data export has readable values, no internal ids and no staff-only notes', () => {
  const src = {
    me: { student: { id: 'secret-id', name: 'Asha', studentCode: 'MRK0001', gender: 'female', status: 'active' }, charges: [{ id: 'c1', period: '2026-12', status: 'paid' }],
      payments: [{ id: 'p1', chargeId: 'c1', method: 'upi', reference: '' }] },
    complaints: [{ comments: [{ internal: true, body: 'staff only' }, { internal: false, body: 'hello', authorRole: 'manager' }], history: [] } as unknown as ComplaintView],
    leave: [], visitors: [], feedback: [], documents: [{ type: 'id_proof', status: 'uploaded' }],
  } as unknown as MyDataSources;
  const out = buildMyData(src, '2026-12-28T00:00:00.000Z');
  const text = JSON.stringify(out);
  expect(out.payments[0]).toMatchObject({ forPeriod: '2026-12', method: 'UPI', reference: null });
  expect(out.documents[0].document).toBe('ID proof');
  expect(text).not.toContain('secret-id');
  expect(text).not.toContain('staff only');
  expect(text).toContain('hello');
});
