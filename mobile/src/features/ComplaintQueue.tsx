import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { complaints } from '@/api/services';
import { Select } from '@/components/Select';
import { Badge, Body, Card, Chips, Columns, Empty, ErrorState, Field, Loading, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { ComplaintCategory, ComplaintStatus, Priority } from '@/contract/domain';
import { useApi } from '@/hooks/api';
import { ago, humanize } from '@/lib/format';
import { COMPLAINT_CATEGORIES, PRIORITIES } from '@/lib/labels';
import { matchesText } from '@/lib/list';

/** Complaints for staff: a manager sees their property, an owner every property. */
export function ComplaintQueue({ basePath }: { basePath: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<ComplaintStatus | 'all'>('open');
  const [category, setCategory] = useState<ComplaintCategory | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [search, setSearch] = useState('');
  const list = useApi(['complaints', status], () => complaints.list(status === 'all' ? {} : { status }));
  const rows = (list.data ?? []).filter((c) => (!category || c.category === category) && (!priority || c.priority === priority)
    && matchesText(search, c.ticketNo, c.title, c.studentName, c.roomNumber, c.assigneeName));
  return (
    <>
      <Chips<ComplaintStatus | 'all'> value={status} onChange={setStatus}
        options={[{ value: 'open', label: 'Open' }, { value: 'in_progress', label: 'In progress' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }, { value: 'all', label: 'All' }]} />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Title, resident, room or ticket" autoCorrect={false} />
      <Columns>
        <Select<ComplaintCategory | ''> label="Category" value={category} onChange={setCategory} options={[{ value: '', label: 'Any' }, ...COMPLAINT_CATEGORIES]} />
        <Select<Priority | ''> label="Priority" value={priority} onChange={setPriority} options={[{ value: '', label: 'Any' }, ...PRIORITIES]} />
      </Columns>
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title="Nothing here" icon="checkmark-circle-outline" />
      ) : rows.map((c) => (
        <Card key={c.id} onPress={() => router.push(`${basePath}/${c.id}` as never)} accessibilityLabel={c.title}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Strong>{c.title}</Strong>
            <Badge label={c.priority} tone={c.priority === 'urgent' ? 'bad' : c.priority === 'high' ? 'warn' : 'neutral'} />
          </View>
          <Body muted>{c.studentName}{c.roomNumber ? ` · Room ${c.roomNumber}` : ''} · {humanize(c.category)}</Body>
          <Body muted>{c.ticketNo} · {humanize(c.status)} · {ago(c.createdAt)}{c.assigneeName ? ` · ${c.assigneeName}` : ''}</Body>
        </Card>
      ))}
    </>
  );
}
