import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { maintenance, staff } from '@/api/services';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Chips, ErrorState, Field, Loading, Notice, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { Priority } from '@/contract/domain';
import type { MaintenanceUpdate, MaintenanceView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { dateTime, humanize, inr } from '@/lib/format';
import { PRIORITIES } from '@/lib/labels';
import { TICKET_NEXT } from '@/lib/requests';
import { UNASSIGNED, staffOptions, ticketStaff, toAssigneeId } from '@/lib/staff';

export default function Ticket() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useApi(['maintenance'], () => maintenance.list());
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const t = list.data?.find((x) => x.id === id);
  if (!t) return <Screen><Body>This ticket was not found.</Body></Screen>;
  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
          <Body muted>{t.ticketNo}</Body>
          <Badge label={t.status} />
        </View>
        <Strong>{t.title}</Strong>
        {!!t.description && <Body>{t.description}</Body>}
        <Body muted>{humanize(t.category)} · {t.location} · {humanize(t.priority)} priority</Body>
        <Body muted>Raised {dateTime(t.createdAt)} · updated {dateTime(t.updatedAt)}</Body>
        {t.actualCost !== undefined && <Body>Cost {inr(t.actualCost)} (estimated {inr(t.estimatedCost)})</Body>}
        {t.status === 'completed' && <Body muted>Done by {[t.assigneeName, t.vendor].filter(Boolean).join(' · ') || 'nobody recorded'}</Body>}
      </Card>
      {t.status !== 'completed' && (
        <>
          <Status t={t} />
          {/* Remounted after each save, so the form shows what is stored now. */}
          <Details key={t.updatedAt} t={t} />
        </>
      )}
    </Screen>
  );
}

function Status({ t }: { t: MaintenanceView }) {
  const update = useAction(maintenance.update);
  const [cost, setCost] = useState<string | null>(null);

  function finish() {
    // The API needs the actual cost to close a ticket (0 is fine for in-house work).
    if (!/^\d+$/.test((cost ?? '').trim())) { update.setFieldErrors({ actualCost: 'Enter the actual cost in whole rupees (0 if none)' }); return; }
    void update.run(t.id, { status: 'completed', actualCost: Number(cost) });
  }

  return (
    <Section title="Move to">
      <Notice error={update.error} />
      {cost !== null ? (
        <>
          <Field label="Actual cost (₹)" value={cost} onChangeText={setCost} keyboardType="number-pad" error={update.fieldErrors.actualCost} autoFocus />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Back" variant="secondary" onPress={() => setCost(null)} style={{ flex: 1 }} />
            <Button title="Mark done" loading={update.busy} onPress={finish} style={{ flex: 1 }} />
          </View>
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {TICKET_NEXT[t.status].map((s) => (
            <Button key={s} title={s === 'completed' ? 'Done' : humanize(s)} variant={s === 'completed' ? 'primary' : 'secondary'} disabled={update.busy}
              onPress={() => (s === 'completed' ? setCost('') : void update.run(t.id, { status: s }))} style={{ flex: 1 }} />
          ))}
        </View>
      )}
    </Section>
  );
}

function Details({ t }: { t: MaintenanceView }) {
  const team = useApi(['staff', t.propertyId], () => staff.list({ propertyId: t.propertyId }));
  const update = useAction(maintenance.update);
  const [who, setWho] = useState(t.assigneeStaffId ?? UNASSIGNED);
  const [priority, setPriority] = useState<Priority>(t.priority);
  const [vendor, setVendor] = useState(t.vendor ?? '');
  const [estimate, setEstimate] = useState(String(t.estimatedCost));

  const patch: MaintenanceUpdate = {};
  if (who !== (t.assigneeStaffId ?? UNASSIGNED)) patch.assigneeStaffId = toAssigneeId(who);
  if (priority !== t.priority) patch.priority = priority;
  if (vendor.trim() !== (t.vendor ?? '')) patch.vendor = vendor.trim();
  if (estimate.trim() !== String(t.estimatedCost)) patch.estimatedCost = Number(estimate);

  function save() {
    if (!/^\d+$/.test(estimate.trim())) { update.setFieldErrors({ estimatedCost: 'Enter whole rupees, 0 if unknown' }); return; }
    void update.run(t.id, patch);
  }

  return (
    <Section title="Who and how much">
      <Select<string> label="Assigned to" value={who} onChange={setWho} error={update.fieldErrors.assigneeStaffId ?? team.error?.message} options={staffOptions(ticketStaff(team.data ?? [], t.propertyId, t.assigneeStaffId))} />
      <Field label="Outside vendor" value={vendor} onChangeText={setVendor} error={update.fieldErrors.vendor} placeholder="Optional" maxLength={120} />
      <Field label="Estimated cost (₹)" value={estimate} onChangeText={setEstimate} error={update.fieldErrors.estimatedCost} keyboardType="number-pad" />
      <Chips<Priority> label="Priority" value={priority} onChange={setPriority} options={PRIORITIES} />
      <Notice error={update.error} />
      <Button title="Save" onPress={save} loading={update.busy} disabled={Object.keys(patch).length === 0} />
    </Section>
  );
}
