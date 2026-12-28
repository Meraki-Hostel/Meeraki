import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { rooms } from '@/api/services';
import { Select } from '@/components/Select';
import { Button, Chips, Empty, ErrorState, Field, Loading, Screen, Stat, StatGrid } from '@/components/ui';
import { space } from '@/components/theme';
import { RoomCard } from '@/features/RoomCard';
import { useApi } from '@/hooks/api';
import { ROOM_FILTERS, floorLabel, matchesRoom, type RoomFilter } from '@/lib/beds';

/** The bed board: who is where and what is free. Tap a bed to allot, transfer, vacate or block it. */
export default function Rooms() {
  const router = useRouter();
  const { room } = useLocalSearchParams<{ room?: string }>();
  const list = useApi(['rooms'], () => rooms.list());
  const [show, setShow] = useState<RoomFilter>('all');
  const [floor, setFloor] = useState('');
  const [search, setSearch] = useState('');
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const all = list.data ?? [];
  const beds = all.flatMap((r) => r.beds);
  const count = (s: string) => String(beds.filter((b) => b.status === s).length);
  const floors = [...new Set(all.map((r) => r.floor))].sort((a, b) => a - b);
  // A link to one room (?room=) puts it first.
  const shown = all.filter((r) => (floor === '' || String(r.floor) === floor) && matchesRoom(r, show, search))
    .sort((a, b) => Number(b.id === room) - Number(a.id === room));

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="Add rooms" icon="add" onPress={() => router.push('/manager/rooms/new')} style={{ marginBottom: space.md }} />
      {all.length === 0 ? <Empty title="No rooms yet" body="Add rooms and their beds are created for you." icon="bed-outline" /> : (
        <>
          <StatGrid>
            <Stat label="Total beds" value={String(beds.length)} />
            <Stat label="Free" value={count('available')} tone="good" />
            <Stat label="Occupied" value={count('occupied')} />
            <Stat label="Blocked" value={count('unavailable')} />
          </StatGrid>
          <Field label="Search" value={search} onChangeText={setSearch} placeholder="Room number or resident" autoCorrect={false} />
          {floors.length > 1 && (
            <Select<string> label="Floor" value={floor} onChange={setFloor} options={[{ value: '', label: 'All floors' }, ...floors.map((f) => ({ value: String(f), label: floorLabel(f) }))]} />
          )}
          <Chips<RoomFilter> value={show} onChange={setShow} options={ROOM_FILTERS} />
          {shown.length === 0 && <Empty title="No rooms match" icon="bed-outline" />}
          {shown.map((r) => (
            <RoomCard key={r.id} room={r} onBed={(b) => router.push({ pathname: '/manager/rooms/bed', params: { id: b.id } })}
              footer={<Button title="Edit room" icon="create-outline" variant="ghost" onPress={() => router.push({ pathname: '/manager/rooms/edit', params: { id: r.id } })} />} />
          ))}
        </>
      )}
    </Screen>
  );
}
