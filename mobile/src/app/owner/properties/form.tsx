import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { properties, staff } from '@/api/services';
import { Select } from '@/components/Select';
import { Body, Button, Chips, Columns, ErrorState, Field, Loading, MultiChips, Notice, Screen, Section } from '@/components/ui';
import type { PropertyStatus, PropertyType } from '@/contract/domain';
import type { PropertyInput, PropertyWithStats } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { propertyForm, toPropertyInput, validateProperty, type PropertyForm } from '@/lib/forms';
import { AMENITIES, PROPERTY_STATUSES, PROPERTY_TYPES, asOptions } from '@/lib/labels';

/** Add a property, or edit one (`?id=`). */
export default function PropertyFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const p = useApi(['properties', id], () => properties.get(id!), { enabled: !!id });
  if (!id) return <Form />;
  if (p.loading) return <Loading />;
  if (p.error || !p.data) return <Screen><ErrorState error={p.error} onRetry={p.refetch} /></Screen>;
  return <Form property={p.data} />;
}

function Form({ property }: { property?: PropertyWithStats }) {
  const router = useRouter();
  const [f, setF] = useState(() => propertyForm(property));
  const managers = useApi(['staff', 'managers'], () => staff.list({ role: 'manager' }));
  const save = useAction((input: PropertyInput) => (property ? properties.update(property.id, input) : properties.create(input)));
  const e = save.fieldErrors;
  const set = <K extends keyof PropertyForm>(k: K) => (v: PropertyForm[K]) => setF((x) => ({ ...x, [k]: v }));

  async function send() {
    if (await save.run(toPropertyInput(f))) router.back();
  }
  function submit() {
    const errors = validateProperty(f, property?.code);
    save.setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    if (property && f.status === 'inactive' && property.status !== 'inactive') {
      Alert.alert(`Mark ${property.name} inactive?`, `Its ${property.stats.students} residents, dues and history stay, and you can make it active again at any time.`, [
        { text: 'Cancel', style: 'cancel' }, { text: 'Mark inactive', style: 'destructive', onPress: () => { void send(); } },
      ]);
      return;
    }
    void send();
  }

  // Keep amenities typed on the web that are not in the standard list.
  const amenities = [...new Set([...AMENITIES, ...f.amenities])];
  const people = (managers.data ?? []).filter((m) => m.status !== 'inactive');

  return (
    <Screen>
      <Field label="Property name" value={f.name} onChangeText={set('name')} error={e.name} placeholder="e.g. Crown Residency" maxLength={120} />
      <Columns>
        <Field label="Code" value={f.code} onChangeText={(v) => set('code')(v.toUpperCase())} error={e.code} placeholder="CRN" autoCapitalize="characters" maxLength={Math.max(3, property?.code.length ?? 0)} hint="Up to 3 letters" />
        <Field label="Base rent (₹/bed)" value={f.baseRent} onChangeText={set('baseRent')} error={e.baseRent} keyboardType="number-pad" />
      </Columns>
      <Chips<PropertyType> label="For" value={f.type} onChange={set('type')} options={PROPERTY_TYPES} />
      <Chips<PropertyStatus> label="Status" value={f.status} onChange={set('status')} options={PROPERTY_STATUSES} />

      <Section title="Where it is">
        <Field label="Address" value={f.address} onChangeText={set('address')} error={e.address} multiline />
        <Columns>
          <Field label="Locality" value={f.locality} onChangeText={set('locality')} error={e.locality} />
          <Field label="City" value={f.city} onChangeText={set('city')} error={e.city} />
        </Columns>
        <Columns>
          <Field label="Pincode" value={f.pincode} onChangeText={set('pincode')} error={e.pincode} keyboardType="number-pad" maxLength={6} />
          <Field label="Front desk phone" value={f.phone} onChangeText={set('phone')} error={e.phone} keyboardType="phone-pad" />
        </Columns>
      </Section>

      <Section title="Running it">
        <Select label="Manager" value={f.managerStaffId} onChange={set('managerStaffId')} error={e.managerStaffId ?? managers.error?.message}
          placeholder="Assign later" hint="Not listed? Add them under Staff first."
          options={people.map((m) => ({ value: m.id, label: m.name, hint: m.propertyName && m.propertyId !== property?.id ? `Now at ${m.propertyName}` : m.phone }))} />
        <MultiChips label="Amenities" options={asOptions(amenities)} values={f.amenities} onChange={set('amenities')} />
      </Section>

      <Notice error={save.error} />
      {Object.keys(e).length > 0 && <Notice message="Check the fields marked in red." />}
      <Button title={property ? 'Save changes' : 'Add property'} onPress={submit} loading={save.busy} />
      {!property && <Body muted>Next, add staff for it. The manager then adds rooms and residents.</Body>}
    </Screen>
  );
}
