import type { AnnouncementAudience } from '@/contract/domain';

export type NoticeStatus = 'published' | 'draft' | 'archived';

export const NOTICE_STATUSES: { value: NoticeStatus; label: string }[] = [
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
  { value: 'archived', label: 'Archived' },
];

/** Who a notice reaches, in words ("All residents", "Floor 2, 3", "Rooms 101, 102"). */
export function audienceLabel(a: AnnouncementAudience | undefined): string {
  if (!a || a.type === 'all') return 'All residents';
  const values = a.values.join(', ');
  return a.type === 'floors' ? `Floor ${values}` : `Rooms ${values}`;
}

export function byStatus<T extends { status: string }>(list: readonly T[], status: NoticeStatus): T[] {
  return list.filter((n) => n.status === status);
}

export function countByStatus(list: readonly { status: string }[]): Record<NoticeStatus, number> {
  return {
    published: byStatus(list, 'published').length,
    draft: byStatus(list, 'draft').length,
    archived: byStatus(list, 'archived').length,
  };
}

/** Room numbers typed with commas or spaces, spelled the way the rooms are, plus any that do not exist. */
export function pickRooms(text: string, rooms: readonly { number: string }[]): { values: string[]; unknown: string[] } {
  const known = new Map(rooms.map((r) => [r.number.toLowerCase(), r.number]));
  const typed = [...new Set(text.split(/[,\s]+/).filter(Boolean).map((t) => t.toLowerCase()))];
  return { values: typed.flatMap((t) => known.get(t) ?? []), unknown: typed.filter((t) => !known.has(t)) };
}

/** Archived notices can no longer be edited, published or archived again. */
export const canChange = (status: string) => status !== 'archived';
export const canPublish = (status: string) => status === 'draft';
