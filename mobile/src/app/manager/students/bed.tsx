import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { toApiError } from '@/api/errors';
import { rooms, students } from '@/api/services';
import { Select } from '@/components/Select';
import { Body, Button, Card, ErrorState, Field, Loading, Notice, Screen, Strong } from '@/components/ui';
import type { RoomWithBeds, StudentListItem } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { freeBeds } from '@/lib/beds';
import { inr } from '@/lib/format';

/** Give a resident a bed, or move them to another one. */
export default function ResidentBed() {
  const { id, bedId } = useLocalSearchParams<{ id: string; bedId?: string }>();
  const d = useApi(['students', id], () => students.get(id));
  const list = useApi(['rooms'], () => rooms.list());
  if (d.loading || list.loading) return <Loading />;
  if (d.error || !d.data) return <Screen><ErrorState error={d.error} onRetry={d.refetch} /></Screen>;
  if (list.error || !list.data) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  if (d.data.student.status === 'moved_out') return <Screen><Body>This resident has moved out. Mark them active again before giving them a bed.</Body></Screen>;
  return <Form person={d.data.student} list={list.data} initial={bedId} />;
}

function Form({ person: p, list, initial }: { person: StudentListItem; list: RoomWithBeds[]; initial?: string }) {
  const router = useRouter();
  const beds = freeBeds(list);
  const [bedId, setBedId] = useState(beds.some((b) => b.value === initial) ? initial! : '');
  const [rent, setRent] = useState(String(p.monthlyRent));
  const bed = beds.find((b) => b.value === bedId);
  // Set when the move went through but the rent didn't: only the rent is left to save.
  const [rentProblem, setRentProblem] = useState<string>();

  const saveRent = useAction((monthlyRent: number) => students.update(p.id, { monthlyRent }));
  /** Resolves to the reason if only the rent could not be saved. */
  const save = useAction(async (bed: string, monthlyRent: number): Promise<string | undefined> => {
    const changed = monthlyRent !== p.monthlyRent;
    // Someone waiting is billed as soon as they get a bed, so their rent has to be right first.
    if (changed && p.status === 'pending') await students.update(p.id, { monthlyRent });
    await rooms.assignBed(p.id, bed);
    if (changed && p.status !== 'pending') {
      try { await students.update(p.id, { monthlyRent }); } catch (e) { return toApiError(e).message; }
    }
    return undefined;
  });
  const rentAction = rentProblem ? saveRent : save;

  async function submit() {
    if (!/^\d+$/.test(rent.trim()) || Number(rent) <= 0) { rentAction.setFieldErrors({ monthlyRent: 'Enter the rent in whole rupees' }); return; }
    if (rentProblem) {
      if (await saveRent.run(Number(rent))) router.back();
      return;
    }
    const done = await save.runFor(bedId, Number(rent));
    if (!done.ok) return;
    if (done.value) setRentProblem(done.value); else router.back();
  }

  return (
    <Screen>
      <Card>
        <Strong>{p.name}</Strong>
        <Body muted>{p.studentCode} · {p.roomNumber ? `now in room ${p.roomNumber}, bed ${p.bedLabel}` : 'waiting for a bed'} · pays {inr(p.monthlyRent)} a month</Body>
      </Card>
      {rentProblem ? (
        <>
          <Notice tone="warn" message={`${p.name} has been moved. Only the new rent was not saved: ${rentProblem}`} />
          <Field label="Monthly rent (₹)" value={rent} onChangeText={setRent} error={saveRent.fieldErrors.monthlyRent} keyboardType="number-pad" />
          <Notice error={saveRent.error} />
          <Button title="Save the rent" onPress={() => { void submit(); }} loading={saveRent.busy} />
        </>
      ) : beds.length === 0 ? <Body>No bed is free. Vacate one, or add a room.</Body> : (
        <>
          <Select<string> label={p.bedId ? 'Move to' : 'Bed'} value={bedId} onChange={setBedId} placeholder="Choose a free bed" options={beds} />
          <Field label="Monthly rent (₹)" value={rent} onChangeText={setRent} error={save.fieldErrors.monthlyRent} keyboardType="number-pad"
            hint="The rent stays the same unless you change it here. Dues already raised do not change." />
          {bed && bed.rent !== Number(rent) && <Button title={`Use this room's rent, ${inr(bed.rent)}`} variant="ghost" onPress={() => setRent(String(bed.rent))} />}
          <Notice error={save.error} />
          <Button title={p.bedId ? 'Move resident' : 'Allot bed'} disabled={!bed} onPress={() => { void submit(); }} loading={save.busy} />
        </>
      )}
    </Screen>
  );
}
