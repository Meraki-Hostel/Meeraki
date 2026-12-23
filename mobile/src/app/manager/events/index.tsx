import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { events } from '@/api/services';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Loading, Notice, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { EventView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { date, humanize, todayISO } from '@/lib/format';

type Timeframe = 'upcoming' | 'past';

export default function ManagerEvents() {
  const router = useRouter();
  const [view, setView] = useState<Timeframe>('upcoming');
  const list = useApi(['events', 'manager'], () => events.list());
  const cancel = useAction(events.setStatus);

  const today = todayISO();
  const all = list.data ?? [];
  // Upcoming: soonest first. Past: most recent first.
  const rows = view === 'upcoming'
    ? all.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    : all.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));

  function confirmCancel(e: EventView) {
    Alert.alert(`Cancel “${e.title}”?`, 'Residents will be notified that this event is cancelled. This cannot be undone.', [
      { text: 'Keep event', style: 'cancel' },
      { text: 'Cancel event', style: 'destructive', onPress: () => { void cancel.run(e.id, 'cancelled'); } },
    ]);
  }

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="New event" icon="add" onPress={() => router.push('/manager/events/form')} style={{ marginBottom: space.md }} />
      <Chips<Timeframe> value={view} onChange={setView} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />
      <Notice error={cancel.error} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title={view === 'upcoming' ? 'No upcoming events' : 'No past events'} icon="calendar-outline" />
      ) : rows.map((e) => (
        <Card key={e.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Strong>{e.title}</Strong>
            <Badge label={e.status} tone={e.status === 'cancelled' ? 'bad' : undefined} />
          </View>
          <Body>{date(e.date)} · {e.startTime}–{e.endTime} · {e.location}</Body>
          <Body muted>{humanize(e.category)} · {e.expectedAttendance}/{e.capacity} expected</Body>
          {e.status === 'scheduled' && (
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
              <Button title="Edit" variant="secondary" style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/manager/events/form', params: { id: e.id } })} />
              <Button title="Cancel event" variant="danger" style={{ flex: 1 }} loading={cancel.busy} onPress={() => confirmCancel(e)} />
            </View>
          )}
        </Card>
      ))}
    </Screen>
  );
}
