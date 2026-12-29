import { useRouter } from 'expo-router';
import { useState } from 'react';
import { properties, staff } from '@/api/services';
import { useUser } from '@/auth/session';
import { Select } from '@/components/Select';
import { Body, Button, Chips, ErrorState, Field, Loading, Notice, Screen, Toggle } from '@/components/ui';
import type { Shift, StaffRole } from '@/contract/domain';
import type { StaffInput, StaffView } from '@/contract/interfaces';
import type { InviteDelivery } from '@/contract/mobile';
import { shareInvite } from '@/features/shareInvite';
import { useAction, useApi } from '@/hooks/api';
import { canSignIn, validateStaff } from '@/lib/forms';
import { SHIFTS, STAFF_ROLES } from '@/lib/labels';
import { canEditStaff } from '@/lib/staff';

/** Add someone to the team, or edit them (`id`). Only an owner can add managers and send sign-in invitations. */
export function StaffForm({ id }: { id?: string }) {
  const me = useUser();
  const list = useApi(['staff', 'all'], () => staff.list(), { enabled: !!id });
  if (!id) return <Fields />;
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const person = list.data?.find((m) => m.id === id);
  if (!person) return <Screen><Body>This person is no longer on the staff list.</Body></Screen>;
  if (!canEditStaff(me, person)) return <Screen><Body>Only the owner can change this person.</Body></Screen>;
  return <Fields person={person} />;
}

function Fields({ person }: { person?: StaffView }) {
  const router = useRouter();
  const owner = useUser().role === 'owner';
  const [f, setF] = useState<Omit<StaffInput, 'propertyId'> & { propertyId: string }>(() => ({
    name: person?.name ?? '', role: person?.role ?? (owner ? 'manager' : 'housekeeping'), propertyId: person?.propertyId ?? '',
    phone: person?.phone ?? '', email: person?.email ?? '', shift: person?.shift ?? 'general', sendInvite: owner && !person,
  }));
  const props = useApi(['properties'], () => properties.list(), { enabled: owner });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const canInvite = owner && !person && canSignIn(f.role);

  const save = useAction(async (input: StaffInput): Promise<InviteDelivery | null> => {
    if (!person) return (await staff.create(input)).invite ?? null;
    const { sendInvite: _drop, propertyId, ...rest } = input;
    void _drop;
    await staff.update(person.id, owner ? { ...rest, propertyId: propertyId ?? null } : rest);
    return null;
  });
  const e = save.fieldErrors;

  async function submit() {
    const input: StaffInput = {
      ...f, name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(),
      propertyId: owner ? f.propertyId || undefined : undefined, sendInvite: canInvite && f.sendInvite,
    };
    const errors = validateStaff(input);
    if (Object.keys(errors).length) { save.setFieldErrors(errors); return; }
    const out = await save.runFor(input);
    if (out.ok) shareInvite(input.name, out.value ?? undefined, () => router.back());
  }

  return (
    <Screen>
      <Field label="Full name" value={f.name} onChangeText={set('name')} error={e.name} />
      <Select<StaffRole> label="Role" value={f.role} onChange={set('role')} error={e.role} options={owner ? STAFF_ROLES : STAFF_ROLES.filter((r) => r.value !== 'manager')}
        hint={owner ? undefined : 'Only the owner can add another manager.'} />
      <Field label="Mobile number" value={f.phone} onChangeText={set('phone')} error={e.phone} keyboardType="phone-pad" />
      <Field label="Email" value={f.email} onChangeText={set('email')} error={e.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      {owner && (
        <Select<string> label="Works at" value={f.propertyId} onChange={set('propertyId')} error={e.propertyId}
          options={[{ value: '', label: 'All properties (head office)' }, ...(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      <Chips<Shift> label="Shift" value={f.shift} onChange={set('shift')} options={SHIFTS} />
      {canInvite && (
        <Toggle label="Invite them to sign in" value={f.sendInvite} onChange={set('sendInvite')} error={e.sendInvite}
          hint="They get a link to choose a password, and then run this property from the app." />
      )}
      <Notice error={save.error} />
      <Button title={person ? 'Save changes' : canInvite && f.sendInvite ? 'Add and invite' : 'Add staff'} onPress={() => { void submit(); }} loading={save.busy} />
    </Screen>
  );
}
