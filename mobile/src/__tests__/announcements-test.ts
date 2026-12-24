import { audienceLabel, byStatus, canChange, canPublish, countByStatus } from '@/lib/announcements';

test('describes who a notice reaches', () => {
  expect(audienceLabel({ type: 'all', values: [] })).toBe('All residents');
  expect(audienceLabel({ type: 'floors', values: ['2', '3'] })).toBe('Floor 2, 3');
  expect(audienceLabel({ type: 'rooms', values: ['101', '102'] })).toBe('Rooms 101, 102');
  expect(audienceLabel(undefined)).toBe('All residents');
});

const list = [
  { id: 'a', status: 'published' },
  { id: 'b', status: 'draft' },
  { id: 'c', status: 'published' },
  { id: 'd', status: 'archived' },
];

test('filters and counts by status', () => {
  expect(byStatus(list, 'published').map((n) => n.id)).toEqual(['a', 'c']);
  expect(byStatus(list, 'draft').map((n) => n.id)).toEqual(['b']);
  expect(byStatus(list, 'archived').map((n) => n.id)).toEqual(['d']);
  expect(countByStatus(list)).toEqual({ published: 2, draft: 1, archived: 1 });
  expect(countByStatus([])).toEqual({ published: 0, draft: 0, archived: 0 });
});

test('archived notices are read-only; only drafts can be published', () => {
  expect(canChange('published')).toBe(true);
  expect(canChange('draft')).toBe(true);
  expect(canChange('archived')).toBe(false);
  expect(canPublish('draft')).toBe(true);
  expect(canPublish('published')).toBe(false);
  expect(canPublish('archived')).toBe(false);
});
