import { useState } from 'react';
import { View } from 'react-native';
import { announcements } from '@/api/services';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Loading, Notice, Screen, Strong } from '@/components/ui';
import { color, space } from '@/components/theme';
import type { AnnouncementCategory } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';
import { ago } from '@/lib/format';
import { ANNOUNCEMENT_CATEGORIES } from '@/lib/labels';

export default function StudentNotices() {
  const list = useApi(['announcements', 'published'], () => announcements.list({ status: 'published' }));
  const markRead = useAction(announcements.markRead);
  const markAll = useAction(announcements.markAllRead);
  const [show, setShow] = useState<'all' | 'unread'>('all');
  const [category, setCategory] = useState<AnnouncementCategory | ''>('');

  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const all = list.data ?? [];
  const unread = all.filter((a) => a.isRead === false).length;
  const rows = all.filter((a) => (show === 'all' || a.isRead === false) && (!category || a.category === category));

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      {all.length > 0 && (
        <>
          <Chips<'all' | 'unread'> value={show} onChange={setShow} options={[{ value: 'all', label: 'All' }, { value: 'unread', label: `Unread (${unread})` }]} />
          <Select<AnnouncementCategory | ''> label="About" value={category} onChange={setCategory} options={[{ value: '', label: 'Anything' }, ...ANNOUNCEMENT_CATEGORIES]} />
        </>
      )}
      <Notice error={markAll.error ?? markRead.error} />
      {unread > 0 && (
        <Button title={`Mark all as read (${unread})`} icon="checkmark-done-outline" variant="secondary"
          loading={markAll.busy} onPress={() => { void markAll.run(); }} style={{ marginBottom: space.md }} />
      )}
      {rows.length === 0 && (all.length
        ? <Empty title={show === 'unread' ? "You've read everything" : 'No notices here'} icon="checkmark-circle-outline" />
        : <Empty title="No notices" body="Notices from your hostel show up here." icon="megaphone-outline" />)}
      {rows.map((a) => (
        <Card key={a.id} style={a.isRead === false && { borderColor: color.primary }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Badge label={a.category} tone={a.category === 'urgent' ? 'bad' : 'brand'} />
            <Body muted>{ago(a.publishedAt ?? a.createdAt)}</Body>
          </View>
          <View style={{ marginTop: space.sm }}><Strong>{a.title}</Strong></View>
          <Body>{a.body}</Body>
          <Body muted>From {a.author}</Body>
          <Button title={a.isRead === false ? 'Mark as read' : 'Mark as unread'} variant="ghost" disabled={markRead.busy} onPress={() => { void markRead.run(a.id, a.isRead === false); }} />
        </Card>
      ))}
    </Screen>
  );
}
