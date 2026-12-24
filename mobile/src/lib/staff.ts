import type { StaffView } from '@/contract/interfaces';
import { humanize } from '@/lib/format';

/** Value of the "nobody" choice in a picker; a real staff id is never this. */
export const UNASSIGNED = 'none';

/** Staff who can take a complaint: everyone at the property except inactive people, A–Z. */
export function assignableStaff(list: StaffView[], propertyId: string): StaffView[] {
  return list
    .filter((s) => s.propertyId === propertyId && s.status !== 'inactive')
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Picker options: "Unassigned" first, then each person with their role. */
export function staffOptions(list: StaffView[]): { value: string; label: string }[] {
  return [{ value: UNASSIGNED, label: 'Unassigned' }, ...list.map((s) => ({ value: s.id, label: `${s.name} · ${humanize(s.role)}` }))];
}

/** What the API expects for a picker choice: an id, or null to clear the assignee. */
export const toAssigneeId = (choice: string): string | null => (choice === UNASSIGNED ? null : choice);
