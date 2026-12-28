import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { maintenance } from '@/api/services';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Screen, Stat, StatGrid, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { MaintenanceStatus, Priority } from '@/contract/domain';
import { useApi } from '@/hooks/api';
import { ago, humanize, inr } from '@/lib/format';
import { PRIORITIES } from '@/lib/labels';
import { matchesText } from '@/lib/list';

export default function Maintenance() {
  const router = useRouter();
  const [status, setStatus] = useState<MaintenanceStatus | 'active'>('active');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [search, setSearch] = useState('');
  const list = useApi(['maintenance'], () => maintenance.list());
  const all = list.data ?? [];
  const active = all.filter((t) => t.status !== 'completed');
  const rows = all.filter((t) => (status === 'active' ? t.status !== 'completed' : t.status === status) && (!priority || t.priority === priority)
    && matchesText(search, t.ticketNo, t.title, t.location, t.vendor, t.assigneeName));

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="New ticket" icon="add" onPress={() => router.push('/manager/maintenance/new')} style={{ marginBottom: space.md }} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : (
        <>
          <StatGrid>
            <Stat label="Not finished" value={String(active.length)} />
            <Stat label="Estimated for these" value={inr(active.reduce((a, t) => a + t.estimatedCost, 0))} />
            <Stat label="Spent so far" value={inr(all.reduce((a, t) => a + (t.actualCost ?? 0), 0))} />
          </StatGrid>
          <View style={{ height: space.md }} />
          <Chips<MaintenanceStatus | 'active'> value={status} onChange={setStatus}
            options={[{ value: 'active', label: 'Active' }, { value: 'open', label: 'Open' }, { value: 'assigned', label: 'Assigned' }, { value: 'in_progress', label: 'In progress' }, { value: 'on_hold', label: 'On hold' }, { value: 'completed', label: 'Done' }]} />
          <Select<Priority | ''> label="Priority" value={priority} onChange={setPriority} options={[{ value: '', label: 'Any' }, ...PRIORITIES]} />
          <Field label="Search" value={search} onChangeText={setSearch} placeholder="Ticket, place, vendor or person" autoCorrect={false} />
          {rows.length === 0 ? <Empty title="No tickets" icon="hammer-outline" /> : rows.map((t) => (
            <Card key={t.id} onPress={() => router.push(`/manager/maintenance/${t.id}`)} accessibilityLabel={t.title}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                <View style={{ flex: 1 }}><Strong>{t.title}</Strong></View>
                <Badge label={t.status} />
              </View>
              <Body muted>{t.ticketNo} · {humanize(t.category)} · {t.location} · {ago(t.createdAt)}</Body>
              <Body muted>
                {[t.assigneeName, t.vendor].filter(Boolean).join(' · ') || 'Nobody assigned'} · {t.actualCost !== undefined ? inr(t.actualCost) : `est. ${inr(t.estimatedCost)}`}
              </Body>
              {(t.priority === 'urgent' || t.priority === 'high') && <Badge label={t.priority} tone={t.priority === 'urgent' ? 'bad' : 'warn'} />}
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
