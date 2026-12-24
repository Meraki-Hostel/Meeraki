import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { announcements } from '@/api/services';
import { Body, Button, Chips, Empty, ErrorState, Field, Loading, Notice, Screen, Strong } from '@/components/ui';
import type { AnnouncementCategory } from '@/contract/domain';
import type { AnnouncementView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { audienceLabel, canChange } from '@/lib/announcements';
import { ANNOUNCEMENT_CATEGORIES } from '@/lib/labels';

/**
 * Posts a new announcement, or (with ?id=) edits an existing one.
 * New ones go to every resident right away; floor/room targeting is on the web app.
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
  const create = useAction(announcements.create);
  const update = useAction(announcements.update);
  const action = existing ? update : create;

  async function submit() {
    const fe: Record<string, string> = {};
    if (!title.trim()) fe.title = 'Add a title';
    if (!body.trim()) fe.body = 'Write the announcement';
    if (Object.keys(fe).length) { action.setFieldErrors(fe); return; }
    const input = { title: title.trim(), body: body.trim(), category };
    const saved = existing
      // Editing sends the notice's own audience back untouched, so a floor/room notice is never widened.
      ? await update.run(existing.id, { ...input, audience: existing.audience })
      : await create.run({ ...input, audience: { type: 'all', values: [] } }, true);
    if (saved) router.back();
  }

  return (
    <Screen>
      {existing ? (
        <>
          <Body muted>Saving changes updates the announcement but does not notify residents again.</Body>
          <Body muted>Audience: <Strong>{audienceLabel(existing.audience)}</Strong>. To change who it reaches, use the web app.</Body>
        </>
      ) : (
        <Body muted>Goes to every resident right away, as an in-app notice and a push notification.</Body>
      )}
      <Notice error={action.error} />
      <Chips<AnnouncementCategory> label="Category" value={category} onChange={setCategory} options={ANNOUNCEMENT_CATEGORIES} />
      <Field label="Title" value={title} onChangeText={setTitle} error={action.fieldErrors.title} maxLength={140} />
      <Field label="Message" value={body} onChangeText={setBody} error={action.fieldErrors.body} multiline />
      <Button title={existing ? 'Save changes' : 'Publish'} icon={existing ? 'checkmark' : 'megaphone-outline'} onPress={() => { void submit(); }} loading={action.busy} />
    </Screen>
  );
}
