import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { rooms, students } from '@/api/services';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, ErrorState, Field, Loading, Notice, Row, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { BedView, RoomWithBeds } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { floorLabel } from '@/lib/beds';
import { humanize, inr } from '@/lib/format';

/** One bed: give it to someone, move or remove the person in it, or block it. */
export default function Bed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useApi(['rooms'], () => rooms.list());
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const room = list.data?.find((r) => r.beds.some((b) => b.id === id));
  const bed = room?.beds.find((b) => b.id === id);
  if (!room || !bed) return <Screen><Body>This bed was not found.</Body></Screen>;

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Card>
        <Strong>Room {room.number}, bed {bed.label}</Strong>
        <Body muted style={{ marginBottom: space.sm }}>{floorLabel(room.floor)} · {humanize(room.type)} · {inr(room.rent)} a month</Body>
        <Badge label={bed.status === 'unavailable' ? 'Blocked' : bed.status === 'available' ? 'Free' : 'Occupied'} tone={bed.status === 'available' ? 'good' : bed.status === 'occupied' ? 'info' : 'neutral'} />
      </Card>
      {bed.status === 'occupied' && <Occupied bed={bed} />}
      {bed.status === 'available' && <Free room={room} bed={bed} />}
      {bed.status === 'unavailable' && <Blocked bed={bed} />}
    </Screen>
  );
}

function Occupied({ bed }: { bed: BedView }) {
  const router = useRouter();
  const vacate = useAction(rooms.vacateBed);
  const { studentId } = bed;
  if (!studentId) return <Body muted>This bed is taken.</Body>;
  const confirm = () => Alert.alert(`Vacate ${bed.studentName ?? 'this resident'}'s bed?`, 'The bed becomes free and the resident waits for a new one. Their dues do not change.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Vacate bed', style: 'destructive', onPress: () => { void vacate.run(studentId); } },
  ]);
  return (
    <Section title="Who is here">
      <Card><Row title={bed.studentName ?? 'Resident'} subtitle={bed.studentCode} icon="person-outline" onPress={() => router.push(`/manager/students/${studentId}`)} /></Card>
      <Notice error={vacate.error} />
      <Button title="Move to another bed" icon="swap-horizontal-outline" onPress={() => router.push({ pathname: '/manager/students/bed', params: { id: studentId } })} />
      <Button title="Vacate bed" variant="secondary" onPress={confirm} loading={vacate.busy} style={{ marginTop: space.sm }} />
    </Section>
  );
}

function Free({ room, bed }: { room: RoomWithBeds; bed: BedView }) {
  const router = useRouter();
  const people = useApi(['students', '', ''], () => students.list());
  const block = useAction((reason: string) => rooms.setBedStatus(bed.id, 'unavailable', reason));
  const [who, setWho] = useState('');
  const [reason, setReason] = useState('');
  const waiting = (people.data ?? []).filter((p) => !p.bedId && p.status !== 'moved_out');

  return (
    <>
      <Section title="Give this bed to someone">
        {room.status === 'maintenance' ? <Body muted>This room is under maintenance. Set it back to active to allot its beds.</Body>
          : people.loading ? <Loading /> : people.error ? <ErrorState error={people.error} onRetry={people.refetch} /> : (
            <>
              {waiting.length === 0 ? <Body muted style={{ marginBottom: space.md }}>Nobody is waiting for a bed.</Body> : (
                <>
                  <Select<string> label="Resident without a bed" value={who} onChange={setWho} options={waiting.map((p) => ({ value: p.id, label: p.name, hint: p.studentCode }))} />
                  <Button title="Continue" disabled={!who} onPress={() => router.replace({ pathname: '/manager/students/bed', params: { id: who, bedId: bed.id } })} style={{ marginBottom: space.sm }} />
                </>
              )}
              <Button title="Admit a new resident here" icon="person-add-outline" variant="secondary" onPress={() => router.replace({ pathname: '/manager/students/form', params: { bedId: bed.id } })} />
            </>
          )}
      </Section>
      <Section title="Block this bed">
        <Field label="Reason" value={reason} onChangeText={setReason} error={block.fieldErrors.reason} placeholder="e.g. Mattress being replaced" />
        <Notice error={block.error} />
        <Button title="Block bed" variant="secondary" loading={block.busy}
          onPress={() => { if (reason.trim()) void block.run(reason.trim()); else block.setFieldErrors({ reason: 'Say why, so others know when it can be used again' }); }} />
      </Section>
    </>
  );
}

function Blocked({ bed }: { bed: BedView }) {
  const open = useAction(() => rooms.setBedStatus(bed.id, 'available'));
  return (
    <Section title="Blocked">
      <Body style={{ marginBottom: space.md }}>{bed.unavailableReason || 'No reason was given.'}</Body>
      <Notice error={open.error} />
      <Button title="Make it available" onPress={() => { void open.run(); }} loading={open.busy} />
    </Section>
  );
}
