import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { inventory, properties } from '@/api/services';
import { useUser } from '@/auth/session';
import { Select } from '@/components/Select';
import { Button, Chips, Field, Notice, Screen } from '@/components/ui';
import { space } from '@/components/theme';
import type { InventoryCategory } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';
import { INVENTORY_CATEGORIES } from '@/lib/labels';

const whole = (v: string) => /^\d+$/.test(v.trim());

/** Add an item to a hostel's inventory. Opening stock is logged as the first stock movement. */
export function InventoryItemForm({ propertyId }: { propertyId?: string }) {
  const router = useRouter();
  const owner = useUser().role === 'owner';
  const props = useApi(['properties'], () => properties.list(), { enabled: owner });
  const [chosen, setChosen] = useState(propertyId ?? '');
  const where = chosen || (props.data?.length === 1 ? props.data[0].id : '');
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<InventoryCategory>('linen');
  const [unit, setUnit] = useState('pcs');
  const [quantity, setQuantity] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [unitCost, setUnitCost] = useState('0');
  const create = useAction(inventory.create);

  async function submit() {
    const fe: Record<string, string> = {};
    if (owner && !where) fe.propertyId = 'Choose a property';
    if (name.trim().length < 2) fe.name = 'Name must be at least 2 characters';
    if (!sku.trim()) fe.sku = 'SKU is required';
    if (!unit.trim()) fe.unit = 'Unit is required';
    if (!whole(quantity)) fe.quantity = 'Enter a whole number (0 or more)';
    if (!whole(reorderLevel)) fe.reorderLevel = 'Enter a whole number (0 or more)';
    if (!whole(unitCost)) fe.unitCost = 'Enter whole rupees (0 or more)';
    if (Object.keys(fe).length) { create.setFieldErrors(fe); return; }
    const ok = await create.run({
      name: name.trim(), sku: sku.trim(), category, unit: unit.trim(),
      propertyId: owner ? where : undefined, quantity: Number(quantity), reorderLevel: Number(reorderLevel), unitCost: Number(unitCost),
    });
    if (ok) router.back();
  }

  return (
    <Screen>
      <Notice error={create.error} />
      {owner && (props.data?.length ?? 0) !== 1 && (
        <Select<string> label="Property" value={where || undefined} onChange={setChosen} error={create.fieldErrors.propertyId ?? props.error?.message}
          options={(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))} />
      )}
      <Field label="Item name" value={name} onChangeText={setName} error={create.fieldErrors.name} placeholder="e.g. Mosquito net" maxLength={120} />
      <Field label="SKU" value={sku} onChangeText={setSku} error={create.fieldErrors.sku} placeholder="e.g. NET-01" autoCapitalize="characters" maxLength={40}
        hint="A short code, unique in this hostel" />
      <Chips<InventoryCategory> label="Category" value={category} onChange={setCategory} options={INVENTORY_CATEGORIES} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Field label="Unit" value={unit} onChangeText={setUnit} error={create.fieldErrors.unit} placeholder="pcs, sets, kg…" maxLength={20} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Opening stock" value={quantity} onChangeText={setQuantity} error={create.fieldErrors.quantity} keyboardType="number-pad" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Field label="Reorder level" value={reorderLevel} onChangeText={setReorderLevel} error={create.fieldErrors.reorderLevel} keyboardType="number-pad"
            hint="Low-stock alert at or below this" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Unit cost (₹)" value={unitCost} onChangeText={setUnitCost} error={create.fieldErrors.unitCost} keyboardType="number-pad" />
        </View>
      </View>
      <Button title="Add item" icon="cube-outline" onPress={() => { void submit(); }} loading={create.busy} />
    </Screen>
  );
}
