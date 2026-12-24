import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { inventory } from '@/api/services';
import { Badge, Body, Card, Empty, ErrorState, Loading, Screen, Section, Stat, StatGrid, Strong } from '@/components/ui';
import { useApi } from '@/hooks/api';
import { dateTime, humanize, inr } from '@/lib/format';

/** One item's stock movements (every stock in and out, and who did it), like the web's history drawer. */
export default function InventoryHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // There is no single-item endpoint; this shares the "All items" list cache with the inventory screen.
  const items = useApi(['inventory', 'all'], () => inventory.list({ lowStockOnly: false }));
  const history = useApi(['inventory', 'transactions', id], () => inventory.transactions({ itemId: id }));
  const item = items.data?.find((i) => i.id === id);
  const rows = history.data ?? [];

  return (
    <Screen onRefresh={() => { items.refetch(); history.refetch(); }} refreshing={history.refreshing}>
      <Stack.Screen options={{ title: item?.name ?? 'Stock history' }} />
      {items.error ? <ErrorState error={items.error} onRetry={items.refetch} /> : item && (
        <>
          <Body muted>{item.sku} · {humanize(item.category)} · {item.propertyName}</Body>
          <StatGrid>
            <Stat label="In stock" value={`${item.quantity} ${item.unit}`} />
            <Stat label="Reorder at" value={String(item.reorderLevel)} />
            <Stat label="Value" value={inr(item.quantity * item.unitCost)} />
          </StatGrid>
        </>
      )}
      <Section title="Stock movements">
        {history.loading ? <Loading /> : history.error ? <ErrorState error={history.error} onRetry={history.refetch} /> : rows.length === 0 ? (
          <Empty title="No movements recorded yet" icon="time-outline" />
        ) : rows.map((t) => (
          <Card key={t.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Strong>{t.type === 'in' ? '+' : '−'}{t.quantity} {t.unit}</Strong>
              <Badge label={t.type === 'in' ? 'Stock in' : 'Stock out'} tone={t.type === 'in' ? 'good' : 'warn'} />
            </View>
            {!!t.note && <Body>{t.note}</Body>}
            <Body muted>{t.by} · {dateTime(t.at)}</Body>
          </Card>
        ))}
      </Section>
    </Screen>
  );
}
