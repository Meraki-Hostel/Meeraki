import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { properties } from '@/api/services';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { PropertyStatus } from '@/contract/domain';
import { useApi } from '@/hooks/api';
import { humanize, inr } from '@/lib/format';
import { PROPERTY_STATUSES } from '@/lib/labels';
import { matchesText } from '@/lib/list';

export default function OwnerProperties() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<PropertyStatus | ''>('');
  const list = useApi(['properties'], () => properties.list());
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const all = list.data ?? [];
  const rows = all.filter((p) => (!status || p.status === status) && matchesText(search, p.name, p.code, p.locality, p.city, p.stats.managerName));

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="Add property" icon="add" onPress={() => router.push('/owner/properties/form')} style={{ marginBottom: space.md }} />
      {all.length > 3 && (
        <>
          <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name, code, city or manager" autoCorrect={false} />
          <Chips<PropertyStatus | ''> value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, ...PROPERTY_STATUSES]} />
        </>
      )}
      {all.length === 0 ? <Empty title="No properties yet" body="Add your first hostel to get started." icon="business-outline" />
        : rows.length === 0 && <Empty title="No properties match" icon="business-outline" />}
      {rows.map((p) => (
        <Card key={p.id} onPress={() => router.push(`/owner/properties/${p.id}`)} accessibilityLabel={p.name}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Strong>{p.name}</Strong>
            <Badge label={p.status} />
          </View>
          <Body muted>{p.locality}, {p.city} · {humanize(p.type)} · {p.stats.managerName ? `Manager: ${p.stats.managerName}` : 'No manager'}</Body>
          <Body>{p.stats.occupiedBeds}/{p.stats.beds} beds ({p.stats.occupancyPct}%) · {inr(p.stats.collectedRent)} of {inr(p.stats.expectedRent)}</Body>
        </Card>
      ))}
    </Screen>
  );
}
