import { DELETION_INFO, DELETION_ROW_SUBTITLE, deletionView } from '@/lib/deletion';

const sentNow = { requestedAt: '2026-12-19T09:31:15.000Z', alreadyRequested: false };

test('an owner is told to contact the StayPookie team, with no request button', () => {
  const v = deletionView('owner');
  expect(v.kind).toBe('owner');
  expect(v.kind === 'owner' && v.message).toContain('StayPookie team');
});

test('a resident or manager who has not asked yet sees the request button', () => {
  expect(deletionView('student')).toEqual({ kind: 'ask' });
  expect(deletionView('manager', null)).toEqual({ kind: 'ask' });
});

test('a new request says the hostel was told and nothing is deleted yet', () => {
  const v = deletionView('student', sentNow);
  expect(v.kind).toBe('sent');
  if (v.kind !== 'sent') return;
  expect(v.title).toBe('Request sent');
  expect(v.message).toContain('30 days');
  expect(v.message).toContain('hostel has been told');
});

test('a repeat request shows the date of the first one', () => {
  const v = deletionView('student', { ...sentNow, alreadyRequested: true });
  expect(v.kind === 'sent' && v.title).toBe('Request already sent');
  expect(v.kind === 'sent' && v.message).toContain('19 Dec 2026');
});

test('a manager is told the owner, not the hostel, was notified', () => {
  const v = deletionView('manager', sentNow);
  expect(v.kind === 'sent' && v.message).toContain('hostel owner');
  expect(DELETION_INFO.manager.intro).toContain('owner');
  expect(DELETION_INFO.student.intro).toContain('30 days');
});

test('the Me screen row names who acts on the request for each role', () => {
  expect(DELETION_ROW_SUBTITLE.student).toContain('hostel');
  expect(DELETION_ROW_SUBTITLE.manager).toContain('owner');
  expect(DELETION_ROW_SUBTITLE.owner).toContain('StayPookie team');
  expect(DELETION_ROW_SUBTITLE.owner).not.toContain('hostel');
});
