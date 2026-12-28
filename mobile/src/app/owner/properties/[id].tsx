import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { payments, properties, rooms, staff, students } from '@/api/services';
import { Badge, Bar, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Notice, Row, Screen, Section, Stat, StatGrid, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { PropertyWithStats, StudentListItem } from '@/contract/interfaces';
import { ActivityList } from '@/features/ActivityList';
import { RoomCard } from '@/features/RoomCard';
import { useAction, useApi } from '@/hooks/api';
import { closedMessage } from '@/lib/closure';
import { date, humanize, inr, period, todayISO } from '@/lib/format';
import { matchesText, recentPeriods } from '@/lib/list';

type Tab = 'overview' | 'rooms' | 'residents' | 'finance' | 'activity';

export default function OwnerProperty() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('overview');
  const p = useApi(['properties', id], () => properties.get(id));
  if (p.loading) return <Loading />;
  if (p.error || !p.data) return <Screen><ErrorState error={p.error} onRetry={p.refetch} /></Screen>;
  const x = p.data;
  return (
    <Screen onRefresh={p.refetch} refreshing={p.refreshing}>
      <Stack.Screen options={{ title: x.name }} />
      <Chips<Tab> value={tab} onChange={setTab} options={[
        { value: 'overview', label: 'Overview' }, { value: 'rooms', label: `Rooms (${x.stats.rooms})` }, { value: 'residents', label: `Residents (${x.stats.students})` },
        { value: 'finance', label: 'Finance' }, { value: 'activity', label: 'Activity' },
      ]} />
      {tab === 'overview' && <Overview x={x} onEdit={() => router.push({ pathname: '/owner/properties/form', params: { id: x.id } })} />}
      {tab === 'rooms' && <Rooms propertyId={x.id} />}
      {tab === 'residents' && <Residents propertyId={x.id} />}
      {tab === 'finance' && <Finance propertyId={x.id} />}
      {tab === 'activity' && <ActivityList propertyId={x.id} />}
    </Screen>
  );
}

function Overview({ x, onEdit }: { x: PropertyWithStats; onEdit: () => void }) {
  const router = useRouter();
  const team = useApi(['staff', x.id], () => staff.list({ propertyId: x.id }));
  const manager = team.data?.find((m) => m.id === x.managerStaffId);
  const call = (n: string) => { void Linking.openURL(`tel:${n}`); };
  return (
    <>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Strong>{x.name}</Strong>
          <Badge label={x.status} />
        </View>
        <Body muted>{x.code} · {humanize(x.type)} · opened {date(x.openedOn)}</Body>
        <Body muted>{x.address}, {x.locality}, {x.city} {x.pincode}</Body>
        <Body muted>Base rent {inr(x.baseRent)} a bed</Body>
        {x.amenities.length > 0 && <Body muted>{x.amenities.join(' · ')}</Body>}
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
          <Button title="Edit" icon="create-outline" variant="secondary" onPress={onEdit} style={{ flex: 1 }} />
          {!!x.phone && <Button title="Call desk" icon="call-outline" variant="secondary" onPress={() => call(x.phone)} style={{ flex: 1 }} />}
        </View>
      </Card>
      <StatGrid>
        <Stat label={`Occupancy (${x.stats.occupiedBeds} of ${x.stats.beds} beds)`} value={`${x.stats.occupancyPct}%`} />
        <Stat label={`Free beds (${x.stats.unavailableBeds} blocked)`} value={String(x.stats.availableBeds)} />
        <Stat label="Collected this month" value={inr(x.stats.collectedRent)} tone="good" />
        <Stat label="Expected this month" value={inr(x.stats.expectedRent)} />
      </StatGrid>
      <Section title="Manager">
        <Card>
          {manager ? (
            <Row title={manager.name} subtitle={`${manager.phone}${manager.email ? ` · ${manager.email}` : ''}`} icon="person-outline"
              right={manager.status !== 'active' ? <Badge label={manager.status} /> : undefined} onPress={manager.phone ? () => call(manager.phone) : undefined} />
          ) : (
            <Row title={x.stats.managerName ?? 'No manager yet'} subtitle={x.stats.managerName ? undefined : 'Tap to choose one'} icon="person-outline" onPress={x.stats.managerName ? undefined : onEdit} />
          )}
        </Card>
      </Section>
      <Section title="More">
        <Card>
          <Row title="Open complaints" subtitle={String(x.stats.openComplaints ?? 0)} icon="chatbubbles-outline" onPress={() => router.push('/owner/complaints')} />
          <Row title="Staff" subtitle={team.data ? `${team.data.length} people` : undefined} icon="people-outline" onPress={() => router.push({ pathname: '/owner/staff', params: { propertyId: x.id } })} />
          <Row title="Events" icon="calendar-outline" onPress={() => router.push({ pathname: '/owner/events', params: { propertyId: x.id } })} />
          <Row title="Inventory" icon="cube-outline" onPress={() => router.push({ pathname: '/owner/inventory', params: { propertyId: x.id } })} />
        </Card>
      </Section>
    </>
  );
}

type RoomFilter = 'all' | 'free' | 'full' | 'maintenance';

function Rooms({ propertyId }: { propertyId: string }) {
  const [show, setShow] = useState<RoomFilter>('all');
  const [search, setSearch] = useState('');
  const list = useApi(['rooms', propertyId], () => rooms.list({ propertyId }));
  if (list.loading) return <Loading />;
  if (list.error) return <ErrorState error={list.error} onRetry={list.refetch} />;
  const all = list.data ?? [];
  if (all.length === 0) return <Empty title="No rooms yet" body="The property's manager adds rooms from their own app." icon="bed-outline" />;
  const rows = all.filter((r) => matchesText(search, r.number, ...r.beds.map((b) => b.studentName))
    && (show === 'all' || (show === 'maintenance' ? r.status === 'maintenance'
      : show === 'free' ? r.status === 'active' && r.beds.some((b) => b.status === 'available') : r.beds.every((b) => b.status !== 'available'))));
  return (
    <>
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Room number or resident" autoCorrect={false} />
      <Chips<RoomFilter> value={show} onChange={setShow} options={[{ value: 'all', label: 'All' }, { value: 'free', label: 'Has a free bed' }, { value: 'full', label: 'Full' }, { value: 'maintenance', label: 'Maintenance' }]} />
      {rows.length === 0 && <Empty title="No rooms match" icon="bed-outline" />}
      {rows.map((r) => <RoomCard key={r.id} room={r} />)}
    </>
  );
}

function Residents({ propertyId }: { propertyId: string }) {
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'current' | 'moved_out'>('current');
  const list = useApi(['students', 'property', propertyId], () => students.list({ propertyId }));
  const close = useAction(students.closeAccount);
  const rows = (list.data ?? []).filter((r) => (r.status === 'moved_out') === (show === 'moved_out') && matchesText(search, r.name, r.studentCode, r.roomNumber, r.phone));

  function confirmClose(r: StudentListItem) {
    Alert.alert(`Close ${r.name}'s account?`,
      "This turns off their sign-in and permanently deletes their phone, address, guardian and emergency contacts, documents, complaints, leave, visitor and feedback records, and notifications. It can't be undone.\n\nTheir name, stay dates, charges, payments and receipts are kept for your accounts.", [
        { text: 'Cancel', style: 'cancel' }, { text: 'Close account', style: 'destructive', onPress: () => { void close.run(r.id); } },
      ]);
  }

  return (
    <>
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name, ID, phone or room" autoCorrect={false} />
      <Chips<'current' | 'moved_out'> value={show} onChange={setShow} options={[{ value: 'current', label: 'Living here' }, { value: 'moved_out', label: 'Moved out' }]} />
      <Notice error={close.error} />
      {close.done && close.result && <Notice message={closedMessage(close.result)} tone={close.result.filesLeft ? 'warn' : 'good'} />}
      {show === 'moved_out' && <Body muted style={{ marginBottom: space.sm }}>If someone who has left asks for their data to be deleted, close their account here.</Body>}
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? <Empty title="No residents here" icon="people-outline" /> : rows.map((r) => (
        <Card key={r.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Strong>{r.name}</Strong>
            {r.balance > 0 ? <Badge label={`${inr(r.balance)} due`} tone="bad" /> : <Badge label={r.status} />}
          </View>
          <Body muted>{r.studentCode}{r.roomNumber ? ` · Room ${r.roomNumber}${r.bedLabel ? `-${r.bedLabel}` : ''}` : ''}{r.college ? ` · ${r.college}` : ''}</Body>
          {r.status === 'moved_out' && (r.closedAt
            ? <Body muted>Account closed {date(r.closedAt)}</Body>
            : <Button title="Close account" variant="secondary" loading={close.busy} onPress={() => confirmClose(r)} style={{ marginTop: space.sm }} />)}
        </Card>
      ))}
    </>
  );
}

function Finance({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const now = useApi(['payments', 'summary', propertyId], () => payments.summary({ propertyId }));
  const months = useApi(['payments', 'summary', propertyId, 'six-months'], () => Promise.all(
    recentPeriods(6, todayISO()).map(async (m) => ({ period: m, ...(await payments.summary({ propertyId, period: m })) }))));
  return (
    <>
      {now.loading ? <Loading /> : now.error || !now.data ? <ErrorState error={now.error} onRetry={now.refetch} /> : (
        <StatGrid>
          <Stat label="Expected" value={inr(now.data.expected)} />
          <Stat label="Collected" value={inr(now.data.collected)} tone="good" />
          <Stat label={`Due, not late (${now.data.pendingCount})`} value={inr(now.data.pending)} />
          <Stat label={`Overdue (${now.data.overdueCount})`} value={inr(now.data.overdue)} tone={now.data.overdue ? 'bad' : undefined} />
        </StatGrid>
      )}
      <Section title="Collection, last 6 months">
        {months.loading ? <Loading /> : months.error ? <ErrorState error={months.error} onRetry={months.refetch} /> : (
          <Card>
            {(months.data ?? []).map((m) => (
              <View key={m.period} style={{ marginBottom: space.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.xs }}>
                  <Body>{period(m.period)}</Body>
                  <Body muted>{inr(m.collected)} of {inr(m.expected)}</Body>
                </View>
                <Bar pct={m.expected ? (m.collected / m.expected) * 100 : 0} tone="good" label={`${period(m.period)}: ${m.collectionPct}% collected`} />
              </View>
            ))}
          </Card>
        )}
      </Section>
      <Button title="Open all dues and payments" variant="secondary" onPress={() => router.push('/owner/finance')} />
    </>
  );
}
