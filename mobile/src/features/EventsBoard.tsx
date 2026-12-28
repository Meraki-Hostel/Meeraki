import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { events, properties } from '@/api/services';
import { useUser } from '@/auth/session';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Loading, Notice, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { EventView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { date, humanize, todayISO } from '@/lib/format';

type Timeframe = 'upcoming' | 'past';

/** Events: managers run their own property's, owners every property's. */
export function EventsBoard({ propertyId: from }: { propertyId?: string }) {
  const router = useRouter();
  const owner = useUser().role === 'owner';
  const form = `/${owner ? 'owner' : 'manager'}/events/form`;
  const [view, setView] = useState<Timeframe>('upcoming');
  const [propertyId, setPropertyId] = useState(from ?? '');
  const props = useApi(['properties'], () => properties.list(), { enabled: owner });
  // Same key as the form, which opens an edit from this cache.
  const list = useApi(['events', 'all'], () => events.list());
  const change = useAction(events.setStatus);

  const today = todayISO();
  const all = (list.data ?? []).filter((e) => !propertyId || e.propertyId === propertyId);
  // Upcoming: soonest first. Past: most recent first.
  const rows = view === 'upcoming'
    ? all.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    : all.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));

  function confirmCancel(e: EventView) {
    Alert.alert(`Cancel “${e.title}”?`, 'Residents will be notified that this event is cancelled. This cannot be undone.', [
      { text: 'Keep event', style: 'cancel' },
      { text: 'Cancel event', style: 'destructive', onPress: () => { void change.run(e.id, 'cancelled'); } },
    ]);
  }

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="New event" icon="add" onPress={() => router.push({ pathname: form, params: propertyId ? { propertyId } : {} } as never)} style={{ marginBottom: space.md }} />
      {(props.data ?? []).length > 1 && (
        <Select<string> label="Property" value={propertyId} onChange={setPropertyId}
          options={[{ value: '', label: 'All properties' }, ...(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      <Chips<Timeframe> value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />
      <Notice error={change.error} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title={view === 'upcoming' ? 'No upcoming events' : 'No past events'} icon="calendar-outline" />
      ) : rows.map((e) => (
        <Card key={e.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Strong>{e.title}</Strong>
            <Badge label={e.status} tone={e.status === 'cancelled' ? 'bad' : undefined} />
          </View>
          <Body>{date(e.date)} · {e.startTime}–{e.endTime} · {e.location}</Body>
          <Body muted>{owner ? `${e.propertyName} · ` : ''}{humanize(e.category)} · {e.expectedAttendance}/{e.capacity} expected</Body>
          {!!e.description && <Body muted>{e.description}</Body>}
          {e.status === 'scheduled' && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
              {e.date <= today && <Button title="Mark completed" icon="checkmark" style={{ flexGrow: 1 }} loading={change.busy} onPress={() => { void change.run(e.id, 'completed'); }} />}
              <Button title="Edit" variant="secondary" style={{ flexGrow: 1 }} onPress={() => router.push({ pathname: form, params: { id: e.id } } as never)} />
              <Button title="Cancel event" variant="danger" style={{ flexGrow: 1 }} loading={change.busy} onPress={() => confirmCancel(e)} />
            </View>
          )}
        </Card>
      ))}
    </Screen>
  );
}
