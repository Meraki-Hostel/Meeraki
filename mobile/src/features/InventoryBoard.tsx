import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { inventory, properties } from '@/api/services';
import { useUser } from '@/auth/session';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Notice, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { InventoryCategory } from '@/contract/domain';
import type { InventoryView } from '@/contract/interfaces';
import { ExportButton } from '@/features/ExportButton';
import { useAction, useApi } from '@/hooks/api';
import { humanize, inr } from '@/lib/format';
import { lowStockCount, lowStockFirst } from '@/lib/inventory';
import { INVENTORY_CATEGORIES } from '@/lib/labels';
import { matchesText } from '@/lib/list';

/** Stock on the shelf, running-low items first. Owners see every property, managers their own. */
export function InventoryBoard({ propertyId: from }: { propertyId?: string }) {
  const router = useRouter();
  const owner = useUser().role === 'owner';
  const base = owner ? '/owner/inventory' : '/manager/inventory';
  const [low, setLow] = useState<'low' | 'all'>('all');
  const [propertyId, setPropertyId] = useState(from ?? '');
  const [category, setCategory] = useState<InventoryCategory | ''>('');
  const [search, setSearch] = useState('');
  const props = useApi(['properties'], () => properties.list(), { enabled: owner });
  // One cached list, filtered here; the history screen reads the same one.
  const list = useApi(['inventory', 'all'], () => inventory.list());
  const here = (list.data ?? []).filter((i) => !propertyId || i.propertyId === propertyId);
  const rows = lowStockFirst(here.filter((i) => (low === 'all' || i.lowStock) && (!category || i.category === category) && matchesText(search, i.name, i.sku)));
  const lowCount = lowStockCount(here);
  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="Add item" icon="add" onPress={() => router.push({ pathname: `${base}/new`, params: propertyId ? { propertyId } : {} } as never)} style={{ marginBottom: space.md }} />
      {(props.data ?? []).length > 1 && (
        <Select<string> label="Property" value={propertyId} onChange={setPropertyId}
          options={[{ value: '', label: 'All properties' }, ...(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Item or SKU" autoCorrect={false} />
      <Select<InventoryCategory | ''> label="Category" value={category} onChange={setCategory} options={[{ value: '', label: 'All categories' }, ...INVENTORY_CATEGORIES]} />
      <Chips<'low' | 'all'> value={low} onChange={setLow} options={[{ value: 'all', label: `All items (${here.length})` }, { value: 'low', label: `Low stock (${lowCount})` }]} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title={here.length === 0 ? 'No items yet' : low === 'low' ? 'Nothing is low on stock' : 'No items match'} icon="cube-outline" />
      ) : (
        <>
          <Body muted style={{ marginBottom: space.sm }}>Stock value {inr(rows.reduce((sum, i) => sum + i.quantity * i.unitCost, 0))}</Body>
          {rows.map((i) => <Item key={i.id} i={i} historyPath={`${base}/[id]`} showProperty={owner} />)}
          <ExportButton name="inventory" rows={rows} columns={[
            { header: 'Item', value: (i) => i.name }, { header: 'SKU', value: (i) => i.sku }, { header: 'Property', value: (i) => i.propertyName }, { header: 'Category', value: (i) => i.category },
            { header: 'Quantity', value: (i) => i.quantity }, { header: 'Unit', value: (i) => i.unit }, { header: 'Reorder level', value: (i) => i.reorderLevel }, { header: 'Unit cost', value: (i) => i.unitCost },
          ]} />
        </>
      )}
    </Screen>
  );
}

function Item({ i, historyPath, showProperty }: { i: InventoryView; historyPath: string; showProperty: boolean }) {
  const router = useRouter();
  const adjust = useAction(inventory.adjust);
  const [mode, setMode] = useState<'in' | 'out' | null>(null);
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');

  async function save() {
    const n = Number(qty);
    if (!Number.isInteger(n) || n <= 0) { adjust.setFieldErrors({ quantity: 'Enter a whole number' }); return; }
    if (mode === 'out' && !note.trim()) { adjust.setFieldErrors({ note: 'Say what the stock was used for' }); return; }
    if (mode === 'out' && n > i.quantity) { adjust.setFieldErrors({ quantity: `Only ${i.quantity} ${i.unit} in stock` }); return; }
    if (await adjust.run({ itemId: i.id, type: mode ?? 'in', quantity: n, note: note.trim() })) { setMode(null); setQty(''); setNote(''); }
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Strong>{i.name}</Strong>
        {i.lowStock && <Badge label="Low" tone="bad" />}
      </View>
      <Body>{i.quantity} {i.unit} <Body muted>(reorder at {i.reorderLevel})</Body></Body>
      <Body muted>{showProperty ? `${i.propertyName} · ` : ''}{i.sku} · {humanize(i.category)}</Body>
      <Notice error={adjust.error} />
      {mode ? (
        <View style={{ marginTop: space.sm }}>
          <Field label={mode === 'in' ? `Received (${i.unit})` : `Used / issued (${i.unit})`} value={qty} onChangeText={setQty} keyboardType="numeric" error={adjust.fieldErrors.quantity} autoFocus />
          <Field label={mode === 'in' ? 'Note (optional)' : 'What was it used for?'} value={note} onChangeText={setNote} error={adjust.fieldErrors.note} placeholder={mode === 'in' ? 'e.g. From vendor' : 'e.g. Room 204'} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Back" variant="secondary" onPress={() => setMode(null)} style={{ flex: 1 }} />
            <Button title="Save" onPress={() => { void save(); }} loading={adjust.busy} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
          <Button title="Stock in" icon="add" variant="secondary" onPress={() => setMode('in')} style={{ flex: 1 }} />
          <Button title="Stock out" icon="remove" variant="secondary" onPress={() => setMode('out')} style={{ flex: 1 }} />
          <Button title="History" icon="time-outline" variant="ghost"
            onPress={() => router.push({ pathname: historyPath, params: { id: i.id } } as never)} style={{ flex: 1 }} />
        </View>
      )}
    </Card>
  );
}
