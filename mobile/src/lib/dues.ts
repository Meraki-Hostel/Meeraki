import type { ChargeStatus } from '@/contract/domain';

export type DueFilter = 'unpaid' | ChargeStatus | 'all';

export const DUE_FILTERS: { value: DueFilter; label: string }[] = [
  { value: 'unpaid', label: 'To collect' }, { value: 'overdue', label: 'Overdue' }, { value: 'pending', label: 'Not due yet' },
  { value: 'partial', label: 'Part-paid' }, { value: 'paid', label: 'Paid' }, { value: 'all', label: 'All' },
];

export const matchesDue = (c: { status: ChargeStatus; balance: number }, show: DueFilter) =>
  show === 'all' || (show === 'unpaid' ? c.balance > 0 : c.status === show);

/** Money still owed first, the longest-waiting at the top; then what is settled, newest first. */
export function sortDues<T extends { balance: number; dueDate: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const owed = Number(b.balance > 0) - Number(a.balance > 0);
    if (owed) return owed;
    return a.balance > 0 ? a.dueDate.localeCompare(b.dueDate) : b.dueDate.localeCompare(a.dueDate);
  });
}
