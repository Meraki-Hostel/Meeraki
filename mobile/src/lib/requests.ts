import type { ComplaintStatus, LeaveRequest, MaintenanceStatus, VisitorRequest } from '@/contract/domain';
import { addDaysISO } from './format';

/** Which status a complaint can move to next (the API refuses anything else). */
export const COMPLAINT_NEXT: Record<ComplaintStatus, ComplaintStatus[]> = {
  open: ['in_progress', 'resolved', 'closed'],
  in_progress: ['open', 'resolved', 'closed'],
  resolved: ['in_progress', 'closed'],
  closed: [],
};

/** The same for a maintenance ticket. Choosing an assignee is what makes one "assigned". */
export const TICKET_NEXT: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  open: ['in_progress', 'on_hold', 'completed'],
  assigned: ['in_progress', 'on_hold', 'completed'],
  in_progress: ['on_hold', 'completed'],
  on_hold: ['in_progress'],
  completed: [],
};

/** Approved leave that matters now: who is out, and who leaves or comes back within a week. */
export function leaveBoard<T extends Pick<LeaveRequest, 'status' | 'from' | 'to'>>(list: T[], today: string) {
  const week = addDaysISO(today, 7);
  const approved = list.filter((l) => l.status === 'approved');
  return {
    away: approved.filter((l) => l.from <= today && l.to >= today),
    departing: approved.filter((l) => l.from > today && l.from <= week),
    returning: approved.filter((l) => l.from <= today && l.to >= today && l.to <= week),
  };
}

export function visitorCounts(list: Pick<VisitorRequest, 'status' | 'visitDate' | 'checkInAt'>[], today: string) {
  return {
    expected: list.filter((v) => v.status === 'approved' && v.visitDate === today).length,
    inside: list.filter((v) => v.status === 'checked_in').length,
    toReview: list.filter((v) => v.status === 'pending').length,
    thisMonth: list.filter((v) => !!v.checkInAt && v.visitDate.slice(0, 7) === today.slice(0, 7)).length,
  };
}
