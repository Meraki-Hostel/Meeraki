import { useRouter } from 'expo-router';
import { useState } from 'react';
import { settings } from '@/api/services';
import { Body, Button, Card, Chips, Columns, ErrorState, Field, Loading, Notice, Row, Screen, Section, Toggle } from '@/components/ui';
import type { OrganizationSettings } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';

const NOTIFY: { key: keyof OrganizationSettings['notifications']; label: string; hint: string }[] = [
  { key: 'paymentReceived', label: 'Payments received', hint: 'Each time a manager records rent' },
  { key: 'newComplaint', label: 'Urgent complaints', hint: 'Complaints marked urgent by residents' },
  { key: 'leaveRequests', label: 'Leave requests', hint: 'Copied when managers receive them' },
  { key: 'lowStock', label: 'Low stock', hint: 'When an item drops to its reorder level' },
  { key: 'weeklySummary', label: 'Weekly summary', hint: 'Monday morning summary of all your hostels' },
];
const TIMEOUTS = [{ value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '60', label: '1 hour' }, { value: '240', label: '4 hours' }];

export default function OwnerSettings() {
  const q = useApi(['settings'], settings.get);
  if (q.loading) return <Loading />;
  if (q.error || !q.data) return <Screen><ErrorState error={q.error} onRetry={q.refetch} /></Screen>;
  return <Form saved={q.data} />;
}

type Numbers = 'rentDueDay' | 'lateFeeFlat' | 'lateFeeGraceDays';

function Form({ saved }: { saved: OrganizationSettings }) {
  const router = useRouter();
  // Only what changed is kept and sent, so two people editing different settings don't undo each other.
  const [edits, setEdits] = useState<Partial<OrganizationSettings>>({});
  const [numbers, setNumbers] = useState<Partial<Record<Numbers, string>>>({});
  const save = useAction(settings.update);
  const f = { ...saved, ...edits };
  const e = save.fieldErrors;
  const set = <K extends keyof OrganizationSettings>(k: K) => (v: OrganizationSettings[K]) => { save.reset(); setEdits((x) => ({ ...x, [k]: v })); };
  const number = (k: Numbers) => ({
    value: numbers[k] ?? String(saved[k]), error: e[k], keyboardType: 'number-pad' as const,
    onChangeText: (v: string) => { save.reset(); setNumbers((x) => ({ ...x, [k]: v })); },
  });
  const dirty = Object.keys(edits).length > 0 || Object.keys(numbers).length > 0;

  async function submit() {
    const patch: Partial<OrganizationSettings> = { ...edits };
    const errors: Record<string, string> = {};
    for (const [k, v] of Object.entries(numbers) as [Numbers, string][]) {
      if (/^\d+$/.test(v.trim())) patch[k] = Number(v); else errors[k] = 'Enter a whole number';
    }
    if (Object.keys(errors).length) { save.setFieldErrors(errors); return; }
    if (await save.run(patch)) { setEdits({}); setNumbers({}); }
  }

  return (
    <Screen>
      <Section title="Organization">
        <Body muted>Shown on receipts and invitations.</Body>
        <Field label="Display name" value={f.orgName} onChangeText={set('orgName')} error={e.orgName} />
        <Field label="Legal name" value={f.legalName} onChangeText={set('legalName')} error={e.legalName} />
        <Field label="Contact email" value={f.contactEmail} onChangeText={set('contactEmail')} error={e.contactEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        <Field label="Contact phone" value={f.contactPhone} onChangeText={set('contactPhone')} error={e.contactPhone} keyboardType="phone-pad" />
        <Field label="GSTIN" value={f.gstin} onChangeText={(v) => set('gstin')(v.toUpperCase())} error={e.gstin} autoCapitalize="characters" autoCorrect={false} maxLength={15} />
        <Field label="Website" value={f.website} onChangeText={set('website')} error={e.website} keyboardType="url" autoCapitalize="none" autoCorrect={false} />
        <Field label="Registered address" value={f.address} onChangeText={set('address')} error={e.address} multiline />
      </Section>

      <Section title="Rent rules">
        <Body muted>Used when new monthly charges are raised.</Body>
        <Columns>
          <Field label="Rent due day" {...number('rentDueDay')} hint="Day of the month, 1–28" maxLength={2} />
          <Field label="Grace period (days)" {...number('lateFeeGraceDays')} hint="Before the late fee, 0–30" maxLength={2} />
        </Columns>
        <Field label="Late fee (₹)" {...number('lateFeeFlat')} hint="Added once a month when rent is still unpaid. 0 = off" maxLength={5} />
        <Toggle label="Pro-rate the first month" value={f.prorateFirstMonth} onChange={set('prorateFirstMonth')} hint="A resident who moves in mid-month pays only for the days they stay" />
      </Section>

      <Section title="Notify me about">
        {NOTIFY.map((n) => (
          <Toggle key={n.key} label={n.label} hint={n.hint} value={f.notifications[n.key]} onChange={(v) => set('notifications')({ ...f.notifications, [n.key]: v })} />
        ))}
      </Section>

      <Section title="Security">
        <Toggle label="Require two-step verification" value={f.security.twoFactor} onChange={(v) => set('security')({ ...f.security, twoFactor: v })}
          hint="Saved as your preference. Sign-in codes are not available yet, so it is not enforced." />
        <Chips<string> label="Sign out after inactivity" value={String(f.security.sessionTimeoutMins)} options={TIMEOUTS}
          onChange={(v) => set('security')({ ...f.security, sessionTimeoutMins: Number(v) })} />
        <Body muted>Saved as your preference. Sessions currently last until sign-out or 30 days.</Body>
      </Section>

      <Section title="Rent payouts and plan">
        <Card>
          <Row title="Payout accounts" subtitle="Where online rent is paid out" icon="wallet-outline" onPress={() => router.push('/owner/payouts')} />
          <Row title="Plan & usage" icon="layers-outline" onPress={() => router.push('/owner/plans')} />
        </Card>
      </Section>

      <Notice error={save.error} />
      {save.done && !dirty && <Notice message="Settings saved." tone="good" />}
      <Button title="Save changes" onPress={() => { void submit(); }} loading={save.busy} disabled={!dirty} />
      {dirty && <Button title="Discard changes" variant="ghost" onPress={() => { setEdits({}); setNumbers({}); save.reset(); }} />}
    </Screen>
  );
}
