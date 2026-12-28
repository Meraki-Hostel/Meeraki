import { useRouter } from 'expo-router';
import { useState } from 'react';
import { events, properties } from '@/api/services';
import { useUser } from '@/auth/session';
import { DateField } from '@/components/DateField';
import { Select } from '@/components/Select';
import { Body, Button, Chips, ErrorState, Field, Loading, Notice, Screen } from '@/components/ui';
import type { EventCategory } from '@/contract/domain';
import type { EventView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { toEventInput, validateEvent, type EventFormValues } from '@/lib/eventForm';
import { addDaysISO, todayISO } from '@/lib/format';
import { EVENT_CATEGORIES } from '@/lib/labels';

/** Create (no `id`) or edit an event. An owner says which property it is at; a manager's is always their own. Only scheduled events can be edited. */
export function EventForm({ id, propertyId }: { id?: string; propertyId?: string }) {
  // Same key as the list, so an edit opens from the cache without a round trip.
  const list = useApi(['events', 'all'], () => events.list(), { enabled: !!id });
  if (!id) return <EventFields propertyId={propertyId} />;
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const event = (list.data ?? []).find((e) => e.id === id);
  if (!event) return <Screen><Body>This event no longer exists.</Body></Screen>;
  if (event.status !== 'scheduled') return <Screen><Body>A {event.status} event cannot be edited.</Body></Screen>;
  return <EventFields event={event} />;
}

function EventFields({ event, propertyId }: { event?: EventView; propertyId?: string }) {
  const router = useRouter();
  const owner = useUser().role === 'owner';
  const props = useApi(['properties'], () => properties.list(), { enabled: owner });
  const [chosen, setChosen] = useState(event?.propertyId ?? propertyId ?? '');
  // An owner of a single hostel never has to pick it.
  const where = chosen || (props.data?.length === 1 ? props.data[0].id : '');
  const [f, setF] = useState<EventFormValues>(() => event ? {
    title: event.title, description: event.description, category: event.category, date: event.date,
    startTime: event.startTime, endTime: event.endTime, location: event.location,
    capacity: String(event.capacity), expectedAttendance: String(event.expectedAttendance),
  } : {
    title: '', description: '', category: 'cultural', date: addDaysISO(todayISO(), 7),
    startTime: '18:00', endTime: '20:00', location: '', capacity: '50', expectedAttendance: '0',
  });
  const set = <K extends keyof EventFormValues>(k: K) => (v: EventFormValues[K]) => setF((p) => ({ ...p, [k]: v }));
  const save = useAction((input: ReturnType<typeof toEventInput>) => (event ? events.update(event.id, input) : events.create(input)));

  async function submit() {
    const fe = validateEvent(f);
    if (owner && !where) fe.propertyId = 'Choose a property';
    if (Object.keys(fe).length) { save.setFieldErrors(fe); return; }
    if (await save.run({ ...toEventInput(f), ...(owner && !event ? { propertyId: where } : {}) })) router.back();
  }

  return (
    <Screen>
      <Body muted>Shown to the residents of {owner ? 'the property you choose' : 'your property'}. Times are 24-hour.</Body>
      <Notice error={save.error} />
      {owner && !event && (props.data?.length ?? 0) !== 1 && (
        <Select<string> label="Property" value={where || undefined} onChange={setChosen} error={save.fieldErrors.propertyId ?? props.error?.message}
          options={(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))} />
      )}
      {owner && !!event && <Body muted>At {event.propertyName}. An event can&apos;t move to another property.</Body>}
      <Field label="Title" value={f.title} onChangeText={set('title')} error={save.fieldErrors.title} maxLength={140} />
      <Chips<EventCategory> label="Category" value={f.category} onChange={set('category')} options={EVENT_CATEGORIES} />
      <DateField label="Date" value={f.date} onChange={set('date')} error={save.fieldErrors.date} />
      <Field label="Starts (24-hour)" value={f.startTime} onChangeText={set('startTime')} error={save.fieldErrors.startTime}
        placeholder="18:00" keyboardType="numbers-and-punctuation" maxLength={5} />
      <Field label="Ends (24-hour)" value={f.endTime} onChangeText={set('endTime')} error={save.fieldErrors.endTime}
        placeholder="20:00" keyboardType="numbers-and-punctuation" maxLength={5} />
      <Field label="Place" value={f.location} onChangeText={set('location')} error={save.fieldErrors.location} placeholder="e.g. Terrace" maxLength={140} />
      <Field label="Capacity" value={f.capacity} onChangeText={set('capacity')} error={save.fieldErrors.capacity} keyboardType="number-pad" />
      <Field label="Expected attendance" value={f.expectedAttendance} onChangeText={set('expectedAttendance')}
        error={save.fieldErrors.expectedAttendance} keyboardType="number-pad" hint="Your estimate; can't be more than the capacity" />
      <Field label="Description (optional)" value={f.description} onChangeText={set('description')} error={save.fieldErrors.description} multiline />
      <Button title={event ? 'Save changes' : 'Schedule event'} onPress={() => { void submit(); }} loading={save.busy} />
    </Screen>
  );
}
