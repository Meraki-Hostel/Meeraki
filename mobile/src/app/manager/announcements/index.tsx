import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { announcements } from '@/api/services';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Loading, Notice, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { AnnouncementView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { NOTICE_STATUSES, type NoticeStatus, audienceLabel, byStatus, canChange, canPublish, countByStatus } from '@/lib/announcements';
import { ago } from '@/lib/format';

const EMPTY: Record<NoticeStatus, string> = {
  published: 'No published announcements',
  draft: 'No drafts. Drafts are saved from the web app.',
  archived: 'No archived announcements',
};

export default function Announcements() {
  const router = useRouter();
  const [status, setStatus] = useState<NoticeStatus>('published');
  const list = useApi(['announcements', 'all'], () => announcements.list());
  const publish = useAction(announcements.publish);
  const archive = useAction(announcements.archive);

  const all = list.data ?? [];
  const counts = countByStatus(all);
  const shown = byStatus(all, status);

  function confirmPublish(a: AnnouncementView) {
    Alert.alert('Publish this announcement?', `"${a.title}" will go to ${audienceLabel(a.audience).toLowerCase()} as an in-app notice and a push notification.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Publish', onPress: () => { void publish.run(a.id); } },
    ]);
  }

  function confirmArchive(a: AnnouncementView) {
    Alert.alert('Archive this announcement?', 'It will be hidden from residents. You can still see it under Archived, but it can no longer be edited.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Archive', style: 'destructive', onPress: () => { void archive.run(a.id); } },
    ]);
  }

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="New announcement" icon="add" onPress={() => router.push('/manager/announcements/new')} style={{ marginBottom: space.md }} />
      <Chips<NoticeStatus> value={status} onChange={setStatus}
        options={NOTICE_STATUSES.map((s) => ({ value: s.value, label: `${s.label} (${counts[s.value]})` }))} />
      <Notice error={publish.error ?? archive.error} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : shown.length === 0 ? (
        <Empty title={EMPTY[status]} icon="megaphone-outline" />
      ) : shown.map((a) => (
        <Card key={a.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Badge label={a.category} tone={a.category === 'urgent' ? 'bad' : 'brand'} />
            <Badge label={a.status} />
          </View>
          <View style={{ marginTop: space.sm }}><Strong>{a.title}</Strong></View>
          <Body>{a.body.length > 220 ? `${a.body.slice(0, 220)}…` : a.body}</Body>
          <Body muted>
            {a.author} · {a.publishedAt ? ago(a.publishedAt) : `drafted ${ago(a.createdAt)}`} · {audienceLabel(a.audience)}
            {a.status === 'published' ? ` · read by ${a.readBy.length}` : ''}
          </Body>
          {canChange(a.status) && (
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
              <Button title="Edit" icon="create-outline" variant="secondary" style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/manager/announcements/new', params: { id: a.id } })} />
              {canPublish(a.status) && (
                <Button title="Publish" icon="megaphone-outline" style={{ flex: 1 }} loading={publish.busy} disabled={publish.busy || archive.busy}
                  onPress={() => confirmPublish(a)} />
              )}
              <Button title="Archive" icon="archive-outline" variant="secondary" style={{ flex: 1 }} loading={archive.busy} disabled={publish.busy || archive.busy}
                onPress={() => confirmArchive(a)} />
            </View>
          )}
        </Card>
      ))}
    </Screen>
  );
}
