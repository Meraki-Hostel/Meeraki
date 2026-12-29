import type { RoomWithBeds } from '@/contract/interfaces';
import { humanize, inr } from './format';
import { matchesText } from './list';

export type RoomFilter = 'all' | 'free' | 'full' | 'blocked';
export const ROOM_FILTERS: { value: RoomFilter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'free', label: 'With free beds' }, { value: 'full', label: 'Full' }, { value: 'blocked', label: 'Blocked or under maintenance' },
];

export const floorLabel = (floor: number) => (floor === 0 ? 'Ground floor' : `Floor ${floor}`);

export function matchesRoom(r: RoomWithBeds, show: RoomFilter, search: string): boolean {
  if (!matchesText(search, r.number, ...r.beds.map((b) => b.studentName))) return false;
  if (show === 'free') return r.status === 'active' && r.beds.some((b) => b.status === 'available');
  if (show === 'full') return r.beds.every((b) => b.status === 'occupied');
  if (show === 'blocked') return r.status === 'maintenance' || r.beds.some((b) => b.status === 'unavailable');
  return true;
}

/** Beds that can be given to someone: free, in a room that is not under maintenance. */
export function freeBeds(rooms: RoomWithBeds[]): { value: string; label: string; hint: string; rent: number }[] {
  return rooms.filter((r) => r.status === 'active').flatMap((r) => r.beds.filter((b) => b.status === 'available').map((b) => ({
    value: b.id, label: `Room ${r.number}, bed ${b.label}`, rent: r.rent,
    hint: [floorLabel(r.floor), humanize(r.type), `${inr(r.rent)} a month`, r.ac ? 'AC' : '', r.attachedBath ? 'attached bath' : ''].filter(Boolean).join(' · '),
  })));
}
