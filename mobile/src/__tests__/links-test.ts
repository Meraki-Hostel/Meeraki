import { appRouteFor, HOME, NOTIFICATIONS_ROUTE, searchRouteFor } from '@/lib/links';

test.each([
  ['/student/rent', 'student', '/student/rent'],
  ['/student/leave', 'student', '/student/requests?tab=leave'],
  ['/student/refer', 'student', '/student/refer'],
  ['/student/complaints', 'student', '/student/requests'],
  ['/manager/complaints?id=c-1', 'manager', '/manager/complaints/c-1'],
  ['/owner/complaints?id=c-2', 'owner', '/owner/complaints/c-2'],
  ['/manager/students/s-9', 'manager', '/manager/students/s-9'],
  ['/owner/properties/p-1', 'owner', '/owner/properties/p-1'],
  ['/manager/dashboard', 'manager', '/manager/today'],
  ['/manager/events', 'manager', '/manager/events'],
  ['/manager/feedback', 'manager', '/manager/feedback'],
  ['/owner/finance', 'owner', '/owner/finance'],
  ['/owner/inventory', 'owner', '/owner/inventory'],
] as const)('%s for %s → %s', (link, role, to) => {
  expect(appRouteFor(link, role)).toBe(to);
});

test('web-only pages open the role home, not a dead end', () => {
  expect(appRouteFor('/owner/settings', 'owner')).toBe(HOME.owner);
  expect(appRouteFor('/manager/activity', 'manager')).toBe(HOME.manager);
  expect(appRouteFor('/manager/enquiries', 'manager')).toBe(HOME.manager);
});

test("another role's link, unknown or missing links open the notifications list", () => {
  expect(appRouteFor('/manager/payments', 'student')).toBe(NOTIFICATIONS_ROUTE);
  expect(appRouteFor('/manager/events', 'student')).toBe(NOTIFICATIONS_ROUTE);
  expect(appRouteFor('/student', 'student')).toBe(NOTIFICATIONS_ROUTE);
  expect(appRouteFor('/manager/feedback', 'student')).toBe(NOTIFICATIONS_ROUTE);
  expect(appRouteFor('/student/something-new', 'student')).toBe(NOTIFICATIONS_ROUTE);
  expect(appRouteFor(undefined, 'owner')).toBe(NOTIFICATIONS_ROUTE);
  expect(appRouteFor('https://evil.example/x', 'owner')).toBe(NOTIFICATIONS_ROUTE);
});

test.each([
  ['/manager/students/s-1', 'manager', '/manager/students/s-1'],
  ['/owner/properties/p-1', 'owner', '/owner/properties/p-1'],
  ['/manager/complaints?id=c-1', 'manager', '/manager/complaints/c-1'],
  ['/student/rent', 'student', '/student/rent'],
  ['/notifications', 'student', NOTIFICATIONS_ROUTE],
  ['/profile', 'manager', '/manager/me'],
  ['/help', 'student', '/account/help'],
  ['/help', 'owner', '/account/help'],
] as const)('search result %s for %s → %s', (link, role, to) => {
  expect(searchRouteFor(link, role)).toBe(to);
});

test('search results with no app screen open on the web, not home or notifications', () => {
  expect(searchRouteFor('/manager/staff', 'manager')).toBeNull();
  expect(searchRouteFor('/owner/settings', 'owner')).toBeNull();
  expect(searchRouteFor('/student/something-new', 'student')).toBeNull();
});
