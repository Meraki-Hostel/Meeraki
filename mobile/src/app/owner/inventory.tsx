import { useState } from 'react';
import { View } from 'react-native';
import { inventory, properties } from '@/api/services';
import { Badge, Body, Card, Chips, Empty, ErrorState, Loading, Screen, Strong } from '@/components/ui';
import { color, space } from '@/components/theme';
import { useApi } from '@/hooks/api';
import { humanize } from '@/lib/format';
import { lowStockCount, lowStockFirst } from '@/lib/inventory';

/** Stock across the owner's hostels, running-low items first. Read-only: stock is moved by managers. */
export default function OwnerInventory() {
  const [propertyId, setPropertyId] = useState('all');
  const props = useApi(['properties'], () => properties.list());
  const list = useApi(['inventory', 'owner', propertyId], () => inventory.list(propertyId === 'all' ? {} : { propertyId }));
  const hostels = props.data ?? [];

  const items = lowStockFirst(list.data ?? []);
  const low = lowStockCount(items);

  return (
    <Screen onRefresh={() => { props.refetch(); list.refetch(); }} refreshing={list.refreshing}>
      {hostels.length > 1 && (
        <Chips<string> value={propertyId} onChange={setPropertyId}
          options={[{ value: 'all', label: 'All properties' }, ...hostels.map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : items.length === 0 ? (
        <Empty title="No items" body="Managers add stock items for their hostel." icon="cube-outline" />
      ) : (
        <>
          <Body muted style={{ marginVertical: space.sm }}>
            {low === 0 ? 'Nothing is running low.' : `${low} ${low === 1 ? 'item is' : 'items are'} running low.`}
          </Body>
          {items.map((i) => (
            <Card key={i.id} style={i.lowStock && { borderColor: color.brick }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Strong>{i.name}</Strong>
                {i.lowStock && <Badge label="Low" tone="bad" />}
              </View>
              <Body>{i.quantity} {i.unit} <Body muted>(reorder at {i.reorderLevel})</Body></Body>
              <Body muted>{i.propertyName} · {humanize(i.category)}</Body>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
