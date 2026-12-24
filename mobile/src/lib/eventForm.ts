import type { EventCategory } from '@/contract/domain';
import type { EventInput } from '@/contract/interfaces';
import { isISODate } from '@/lib/format';

/** What the event form holds: numbers stay as typed text until submit. */
export interface EventFormValues {
  title: string;
  description: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  capacity: string;
  expectedAttendance: string;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const COUNT = /^\d+$/;

/**
 * The same rules the API enforces (events.module.js / events.service.js), so
 * mistakes show under the field before a round trip. Keys match the API's
 * field names. An empty object means the form is valid.
 */
export function validateEvent(f: EventFormValues): Record<string, string> {
  const e: Record<string, string> = {};
  const title = f.title.trim();
  if (title.length < 3) e.title = 'Title must be at least 3 characters';
  else if (title.length > 140) e.title = 'Title can be at most 140 characters';
  if (!isISODate(f.date)) e.date = 'Enter a date like 2026-11-20';
  if (!TIME.test(f.startTime)) e.startTime = 'Use 24-hour time like 18:00';
  if (!TIME.test(f.endTime)) e.endTime = 'Use 24-hour time like 20:00';
  if (!e.startTime && !e.endTime && f.startTime >= f.endTime) e.endTime = 'End time must be after the start time';
  const location = f.location.trim();
  if (!location) e.location = 'Where is it?';
  else if (location.length > 140) e.location = 'Location can be at most 140 characters';
  if (f.description.length > 3000) e.description = 'Description can be at most 3000 characters';
  const capacity = f.capacity.trim();
  const attendance = f.expectedAttendance.trim() === '' ? '0' : f.expectedAttendance.trim();
  if (!COUNT.test(capacity)) e.capacity = 'Enter the capacity as a whole number';
  if (!COUNT.test(attendance)) e.expectedAttendance = 'Enter a whole number (0 if unknown)';
  if (!e.capacity && !e.expectedAttendance && Number(attendance) > Number(capacity)) {
    e.expectedAttendance = 'Expected attendance cannot exceed capacity';
  }
  return e;
}

/** The API payload for a valid form. Managers' events always belong to their own property, so no propertyId. */
export function toEventInput(f: EventFormValues): EventInput {
  return {
    title: f.title.trim(),
    description: f.description.trim(),
    category: f.category,
    date: f.date,
    startTime: f.startTime,
    endTime: f.endTime,
    location: f.location.trim(),
    capacity: Number(f.capacity.trim()),
    expectedAttendance: f.expectedAttendance.trim() === '' ? 0 : Number(f.expectedAttendance.trim()),
  };
}
