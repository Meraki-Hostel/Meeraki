import type { EventView } from '@/contract/interfaces';
import { upcomingEvents } from '@/lib/events';

const ev = (id: string, date: string, startTime = '10:00', status: EventView['status'] = 'scheduled') =>
  ({ id, date, startTime, status, title: id }) as EventView;

test('keeps only events from today on, soonest first', () => {
  const list = [ev('late', '2026-06-20'), ev('past', '2026-06-01'), ev('today', '2026-06-10'), ev('soon', '2026-06-12')];
  expect(upcomingEvents(list, '2026-06-10').map((e) => e.id)).toEqual(['today', 'soon', 'late']);
});

test('breaks ties on the same day by start time', () => {
  const list = [ev('evening', '2026-06-10', '18:00'), ev('morning', '2026-06-10', '09:00')];
  expect(upcomingEvents(list, '2026-06-10').map((e) => e.id)).toEqual(['morning', 'evening']);
});

test('skips cancelled and completed events', () => {
  const list = [ev('a', '2026-06-11', '10:00', 'cancelled'), ev('b', '2026-06-11', '10:00', 'completed'), ev('c', '2026-06-11')];
  expect(upcomingEvents(list, '2026-06-10').map((e) => e.id)).toEqual(['c']);
});

test('returns at most three by default and does not change the input', () => {
  const list = ['01', '02', '03', '04', '05'].map((d) => ev(`e${d}`, `2026-06-${d}`));
  const copy = [...list];
  expect(upcomingEvents(list, '2026-06-01')).toHaveLength(3);
  expect(list).toEqual(copy);
});
