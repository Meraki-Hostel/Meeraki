import type { User } from '@/contract/domain';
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

/** Maintenance only accepts people who are working now. Whoever already has the ticket stays on the list. */
export const ticketStaff = (list: StaffView[], propertyId: string, current?: string): StaffView[] =>
  assignableStaff(list, propertyId).filter((s) => s.status === 'active' || s.id === current);

/** Picker options: "Unassigned" first, then each person with their role. */
export function staffOptions(list: StaffView[]): { value: string; label: string }[] {
  return [{ value: UNASSIGNED, label: 'Unassigned' }, ...list.map((s) => ({ value: s.id, label: `${s.name} · ${humanize(s.role)}` }))];
}

/** What the API expects for a picker choice: an id, or null to clear the assignee. */
export const toAssigneeId = (choice: string): string | null => (choice === UNASSIGNED ? null : choice);

/** Owners edit anyone. Managers edit their team, but not another manager or themselves (the API enforces this too). */
export function canEditStaff(me: Pick<User, 'role' | 'staffId'>, person: Pick<StaffView, 'id' | 'role'>): boolean {
  if (me.role === 'owner') return true;
  return me.role === 'manager' && person.role !== 'manager' && person.id !== me.staffId;
}
