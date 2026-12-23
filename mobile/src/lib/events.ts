import type { EventView } from '@/contract/interfaces';

/** The next `count` events happening today or later, soonest first. */
export function upcomingEvents(list: EventView[], today: string, count = 3): EventView[] {
  return list
    .filter((e) => e.status === 'scheduled' && e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .slice(0, count);
}
