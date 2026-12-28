import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { rooms } from '@/api/services';
import { Body, Button, Card, Notice, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import { RoomFields } from '@/features/RoomFields';
import { useAction } from '@/hooks/api';
import { newRoom, toRoomInput, validateRooms, type RoomForm } from '@/lib/forms';

const MAX_ROOMS = 50; // the API's limit for one save

/** Add one room or many. Beds are created from each room's sharing type. */
export default function NewRooms() {
  const router = useRouter();
  const [list, setList] = useState<RoomForm[]>([newRoom()]);
  const save = useAction(rooms.createBulk);
  const errorsOf = (i: number) => Object.fromEntries(Object.entries(save.fieldErrors)
    .filter(([k]) => k.startsWith(`rooms.${i}.`)).map(([k, v]) => [k.slice(`rooms.${i}.`.length), v]));

  async function submit() {
    const errors = validateRooms(list);
    save.setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    if (await save.run(list.map(toRoomInput))) router.back();
  }

  return (
    <Screen>
      {list.map((f, i) => (
        <Card key={i}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm }}>
            <Strong>Room {i + 1}</Strong>
            {list.length > 1 && <Button title="Remove" variant="ghost" onPress={() => { setList(list.filter((_, n) => n !== i)); save.setFieldErrors({}); }} />}
          </View>
          <RoomFields value={f} errors={errorsOf(i)} onChange={(patch) => setList(list.map((r, n) => (n === i ? { ...r, ...patch } : r)))} />
        </Card>
      ))}
      <Button title="Add another room" icon="add" variant="secondary" disabled={list.length >= MAX_ROOMS} onPress={() => setList([...list, newRoom(list[list.length - 1])])} style={{ marginBottom: space.md }} />
      <Notice error={save.error} />
      {Object.keys(save.fieldErrors).length > 0 && <Notice message={save.fieldErrors.rooms ?? 'Check the fields marked in red.'} />}
      <Button title={list.length === 1 ? 'Save room' : `Save ${list.length} rooms`} onPress={() => { void submit(); }} loading={save.busy} />
      <Body muted style={{ marginTop: space.sm }}>A new room starts with the same details as the one before it.</Body>
    </Screen>
  );
}
