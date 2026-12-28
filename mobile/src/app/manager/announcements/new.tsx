import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { announcements, rooms } from '@/api/services';
import { Body, Button, Chips, Empty, ErrorState, Field, Loading, MultiChips, Notice, Screen } from '@/components/ui';
import type { AnnouncementAudience, AnnouncementCategory } from '@/contract/domain';
import type { AnnouncementView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { canChange, pickRooms } from '@/lib/announcements';
import { floorLabel } from '@/lib/beds';
import { ANNOUNCEMENT_CATEGORIES } from '@/lib/labels';

/**
 * Posts a new announcement, or (with ?id=) edits an existing one.
 * It reaches everyone, some floors or some rooms, and can be kept as a draft first.
 */
export default function NewAnnouncement() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return id ? <EditAnnouncement id={id} /> : <AnnouncementForm />;
}

function EditAnnouncement({ id }: { id: string }) {
  const list = useApi(['announcements', 'all'], () => announcements.list());
  if (list.loading) return <Screen><Loading /></Screen>;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const existing = (list.data ?? []).find((a) => a.id === id);
  if (!existing) return <Screen><Empty title="Announcement not found" icon="megaphone-outline" /></Screen>;
  if (!canChange(existing.status)) return <Screen><Empty title="Archived announcements can't be edited" icon="archive-outline" /></Screen>;
  return <AnnouncementForm existing={existing} />;
}

function AnnouncementForm({ existing }: { existing?: AnnouncementView }) {
  const router = useRouter();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [category, setCategory] = useState<AnnouncementCategory>(existing?.category ?? 'general');
  const [reach, setReach] = useState<AnnouncementAudience['type']>(existing?.audience.type ?? 'all');
  const [floors, setFloors] = useState<string[]>(existing?.audience.type === 'floors' ? existing.audience.values : []);
  const [roomText, setRoomText] = useState(existing?.audience.type === 'rooms' ? existing.audience.values.join(', ') : '');
  const all = useApi(['rooms'], () => rooms.list(), { enabled: reach !== 'all' });
  // Floors already chosen stay on the list even if their rooms were removed since.
  const floorList = [...new Set([...(all.data ?? []).map((r) => String(r.floor)), ...floors])].sort((a, b) => Number(a) - Number(b));
  const create = useAction(announcements.create);
  const update = useAction(announcements.update);
  const action = existing ? update : create;

  async function submit(publish: boolean) {
    const fe: Record<string, string> = {};
    if (!title.trim()) fe.title = 'Add a title';
    if (!body.trim()) fe.body = 'Write the announcement';
    let values: string[] = [];
    if (reach === 'floors') {
      values = floors;
      if (!floors.length) fe.audience = 'Choose at least one floor';
    } else if (reach === 'rooms') {
      if (!all.data) { fe.audience = 'The room list has not loaded yet. Try again in a moment.'; } else {
        const picked = pickRooms(roomText, all.data);
        values = picked.values;
        if (picked.unknown.length) fe.audience = `No such room: ${picked.unknown.join(', ')}`;
        else if (!values.length) fe.audience = 'Enter at least one room number';
      }
    }
    if (Object.keys(fe).length) { action.setFieldErrors(fe); return; }
    const input = { title: title.trim(), body: body.trim(), category, audience: { type: reach, values } };
    const saved = existing ? await update.run(existing.id, input) : await create.run(input, publish);
    if (saved) router.back();
  }

  return (
    <Screen>
      {existing?.status === 'published' && <Body muted>Saving updates the notice but does not notify residents again.</Body>}
      <Notice error={action.error} />
      <Chips<AnnouncementCategory> label="Category" value={category} onChange={setCategory} options={ANNOUNCEMENT_CATEGORIES} />
      <Field label="Title" value={title} onChangeText={setTitle} error={action.fieldErrors.title} maxLength={140} />
      <Field label="Message" value={body} onChangeText={setBody} error={action.fieldErrors.body} multiline />
      <Chips<AnnouncementAudience['type']> label="Who gets it" value={reach} onChange={(v) => { setReach(v); action.setFieldErrors({}); }}
        options={[{ value: 'all', label: 'Everyone' }, { value: 'floors', label: 'Some floors' }, { value: 'rooms', label: 'Some rooms' }]} />
      {reach !== 'all' && <Notice error={all.error} />}
      {reach === 'floors' && (all.loading ? <Loading /> : <MultiChips label="Floors" values={floors} onChange={setFloors} error={action.fieldErrors.audience} options={floorList.map((f) => ({ value: f, label: floorLabel(Number(f)) }))} />)}
      {reach === 'rooms' && <Field label="Room numbers" value={roomText} onChangeText={setRoomText} error={action.fieldErrors.audience} placeholder="201, 204, 301" hint="Separate them with commas" autoCorrect={false} />}
      {existing ? <Button title="Save changes" icon="checkmark" onPress={() => { void submit(false); }} loading={action.busy} /> : (
        <>
          <Button title="Publish now" icon="megaphone-outline" onPress={() => { void submit(true); }} loading={action.busy} />
          <Button title="Save as draft" variant="secondary" onPress={() => { void submit(false); }} disabled={action.busy} style={{ marginTop: 8 }} />
          <Body muted>Publishing sends an in-app notice and a push notification right away.</Body>
        </>
      )}
    </Screen>
  );
}
