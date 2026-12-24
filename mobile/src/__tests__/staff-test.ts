import type { StaffView } from '@/contract/interfaces';
import { assignableStaff, staffOptions, toAssigneeId, UNASSIGNED } from '@/lib/staff';

const person = (id: string, name: string, propertyId: string, status: StaffView['status'] = 'active', role: StaffView['role'] = 'maintenance') =>
  ({ id, name, propertyId, status, role }) as StaffView;

test('only people at the complaint’s property who are not inactive, A–Z', () => {
  const list = [
    person('s1', 'Zoya', 'p1'),
    person('s2', 'Asha', 'p1', 'on_leave'),
    person('s3', 'Ravi', 'p2'),
    person('s4', 'Meera', 'p1', 'inactive'),
  ];
  expect(assignableStaff(list, 'p1').map((s) => s.name)).toEqual(['Asha', 'Zoya']);
});

test('options start with Unassigned and show each role', () => {
  const opts = staffOptions([person('s1', 'Asha', 'p1', 'active', 'housekeeping')]);
  expect(opts).toEqual([
    { value: UNASSIGNED, label: 'Unassigned' },
    { value: 's1', label: 'Asha · Housekeeping' },
  ]);
});

test('Unassigned clears the assignee, anything else is the staff id', () => {
  expect(toAssigneeId(UNASSIGNED)).toBeNull();
  expect(toAssigneeId('s1')).toBe('s1');
});
