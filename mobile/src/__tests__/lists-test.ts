import type { RoomWithBeds, StaffView } from '@/contract/interfaces';
import { pickRooms } from '@/lib/announcements';
import { freeBeds, matchesRoom } from '@/lib/beds';
import { toCsv } from '@/lib/csv';
import { matchesDue, sortDues } from '@/lib/dues';
import { matchesText, recentPeriods } from '@/lib/list';
import { COMPLAINT_NEXT, TICKET_NEXT, leaveBoard, visitorCounts } from '@/lib/requests';
import { canEditStaff, ticketStaff } from '@/lib/staff';
import { trendTotals } from '@/lib/trends';

test('search needs every word, in any field', () => {
  expect(matchesText('', 'x')).toBe(true);
  expect(matchesText('asha 101', 'Asha Rao', 101)).toBe(true);
  expect(matchesText('asha 102', 'Asha Rao', 101, undefined)).toBe(false);
});

test('recent months cross a year end', () => {
  expect(recentPeriods(3, '2027-01-05')).toEqual(['2027-01', '2026-12', '2026-11']);
});

describe('csv', () => {
  const csv = (v: string | number | undefined) => toCsv([{ v }], [{ header: 'V', value: (r) => r.v }]).replace(/^\uFEFF/, '').split('\r\n')[1];
  test('quotes what needs it', () => { expect(csv('a,"b"')).toBe('"a,""b"""'); expect(csv(undefined)).toBe(''); });
  test('typed text cannot run as a formula, numbers stay numbers', () => { expect(csv('=1+1')).toBe("'=1+1"); expect(csv(-5)).toBe('-5'); });
});

test('money owed comes first, the longest-waiting at the top', () => {
  const rows = [{ id: 1, balance: 0, dueDate: '2026-12-05' }, { id: 2, balance: 10, dueDate: '2026-12-05' }, { id: 3, balance: 10, dueDate: '2026-11-05' }];
  expect(sortDues(rows).map((r) => r.id)).toEqual([3, 2, 1]);
  expect(matchesDue({ status: 'partial', balance: 5 }, 'unpaid')).toBe(true);
  expect(matchesDue({ status: 'paid', balance: 0 }, 'unpaid')).toBe(false);
});

const room = (number: string, status: 'active' | 'maintenance', beds: string[]) => ({
  id: number, number, floor: 1, type: 'double', rent: 9000, status, beds: beds.map((s, i) => ({ id: `${number}-${i}`, label: 'AB'[i], status: s, studentName: s === 'occupied' ? 'Asha' : undefined })),
}) as unknown as RoomWithBeds;

test('only free beds in working rooms can be given out', () => {
  const rooms = [room('101', 'active', ['occupied', 'available']), room('102', 'maintenance', ['available', 'available']), room('103', 'active', ['unavailable', 'occupied'])];
  expect(freeBeds(rooms).map((b) => b.value)).toEqual(['101-1']);
  const shown = (f: Parameters<typeof matchesRoom>[1], q = '') => rooms.filter((r) => matchesRoom(r, f, q)).map((r) => r.number);
  expect(shown('free')).toEqual(['101']);
  expect(shown('full')).toEqual([]);
  expect(shown('blocked')).toEqual(['102', '103']);
  expect(shown('all', 'asha')).toEqual(['101', '103']);
});

test('typed room numbers become the real ones, unknown ones are named', () => {
  expect(pickRooms('g1, 204  999,204', [{ number: 'G1' }, { number: '204' }])).toEqual({ values: ['G1', '204'], unknown: ['999'] });
});

test('leave board: away, leaving and coming back within a week', () => {
  const l = (id: string, from: string, to: string, status = 'approved') => ({ id, from, to, status }) as { id: string; from: string; to: string; status: 'approved' };
  const b = leaveBoard([l('a', '2026-12-20', '2026-12-28'), l('b', '2026-12-30', '2027-01-09'), l('c', '2026-12-01', '2027-02-01'), l('d', '2026-12-28', '2026-12-29', 'pending')], '2026-12-28');
  expect(b.away.map((x) => x.id)).toEqual(['a', 'c']);
  expect(b.departing.map((x) => x.id)).toEqual(['b']);
  expect(b.returning.map((x) => x.id)).toEqual(['a']);
});

test('visitor counts', () => {
  expect(visitorCounts([
    { status: 'approved', visitDate: '2026-12-28' }, { status: 'approved', visitDate: '2026-12-29' }, { status: 'checked_in', visitDate: '2026-12-28', checkInAt: 'x' },
    { status: 'checked_out', visitDate: '2026-11-28', checkInAt: 'x' }, { status: 'pending', visitDate: '2026-12-30' },
  ], '2026-12-28')).toEqual({ expected: 1, inside: 1, toReview: 1, thisMonth: 1 });
});

test('finished complaints and tickets go nowhere', () => {
  expect(COMPLAINT_NEXT.closed).toEqual([]);
  expect(TICKET_NEXT.completed).toEqual([]);
  expect(COMPLAINT_NEXT.resolved).not.toContain('open');
});

test('who can change staff, and who can take a ticket', () => {
  const me = { role: 'manager' as const, staffId: 'm1' };
  expect(canEditStaff(me, { id: 's1', role: 'cook' })).toBe(true);
  expect(canEditStaff(me, { id: 'm2', role: 'manager' })).toBe(false);
  expect(canEditStaff({ role: 'owner' }, { id: 'm2', role: 'manager' })).toBe(true);
  const team = [{ id: 'a', name: 'A', propertyId: 'p', status: 'active' }, { id: 'b', name: 'B', propertyId: 'p', status: 'on_leave' }] as StaffView[];
  expect(ticketStaff(team, 'p').map((s) => s.id)).toEqual(['a']);
  expect(ticketStaff(team, 'p', 'b').map((s) => s.id)).toEqual(['a', 'b']);
});

test('trend totals add money and average occupancy', () => {
  const p = (expected: number, collected: number, arrears: number, occupancyPct: number) => ({ period: '2026-12', expected, collected, arrears, occupancyPct }) as Parameters<typeof trendTotals>[0][number];
  expect(trendTotals([p(100, 80, 20, 50), p(100, 100, 0, 61)])).toEqual({ expected: 200, collected: 180, arrears: 20, occupancyPct: 56 });
  expect(trendTotals([]).occupancyPct).toBe(0);
});
