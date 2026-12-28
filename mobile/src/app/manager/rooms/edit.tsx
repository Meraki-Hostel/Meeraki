import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { rooms } from '@/api/services';
import { Body, Button, Chips, ErrorState, Loading, Notice, Screen } from '@/components/ui';
import { space } from '@/components/theme';
import type { RoomStatus } from '@/contract/domain';
import type { RoomWithBeds } from '@/contract/interfaces';
import { RoomFields } from '@/features/RoomFields';
import { useAction, useApi } from '@/hooks/api';
import { toRoomInput, validateRoom, type RoomForm } from '@/lib/forms';

export default function EditRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useApi(['rooms'], () => rooms.list());
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const room = list.data?.find((r) => r.id === id);
  return room ? <Form room={room} /> : <Screen><Body>This room was not found.</Body></Screen>;
}

function Form({ room }: { room: RoomWithBeds }) {
  const router = useRouter();
  const [f, setF] = useState<RoomForm>({ number: room.number, floor: String(room.floor), type: room.type, rent: String(room.rent), ac: room.ac, attachedBath: room.attachedBath });
  const [status, setStatus] = useState<RoomStatus>(room.status);
  const save = useAction(rooms.update);

  async function submit() {
    const errors = validateRoom(f);
    save.setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    if (await save.run(room.id, { ...toRoomInput(f), status })) router.back();
  }

  return (
    <Screen>
      <RoomFields value={f} errors={save.fieldErrors} onChange={(patch) => setF({ ...f, ...patch })} />
      <Chips<RoomStatus> label="Status" value={status} onChange={setStatus} options={[{ value: 'active', label: 'Active' }, { value: 'maintenance', label: 'Under maintenance' }]} />
      {status === 'maintenance' && <Body muted style={{ marginBottom: space.md }}>No beds here can be allotted until the room is active again. Anyone living in it stays.</Body>}
      <Notice error={save.error} />
      <Button title="Save room" onPress={() => { void submit(); }} loading={save.busy} />
      <Body muted style={{ marginTop: space.sm }}>The new rent applies to people who move in from now on. To change what a current resident pays, edit that resident. A smaller sharing type is refused while the extra beds are occupied.</Body>
    </Screen>
  );
}
