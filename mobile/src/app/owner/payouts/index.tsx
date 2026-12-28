import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { payouts, properties } from '@/api/services';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Empty, ErrorState, Loading, Notice, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { PayoutAccount } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';
import { PAYOUT_STATUS, isFixable, isVerifying } from '@/lib/payouts';

const OFF = 'off';

/** Bank accounts that receive online rent, and which one each hostel uses. */
export default function PayoutAccounts() {
  const router = useRouter();
  const list = useApi(['payouts'], payouts.list);
  const props = useApi(['properties'], () => properties.list());
  const assign = useAction(payouts.assign);
  const remove = useAction(payouts.remove);

  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const accounts = list.data ?? [];
  const nameOf = (id: string) => props.data?.find((p) => p.id === id)?.name ?? 'a hostel';

  function confirmRemove(a: PayoutAccount) {
    Alert.alert(`Remove "${a.label}"?`, 'It stops being an option for your hostels. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => { void remove.run(a.id); } },
    ]);
  }

  return (
    <Screen onRefresh={() => { list.refetch(); props.refetch(); }} refreshing={list.refreshing}>
      <Body muted>Residents pay rent online by UPI or card. It is paid out to the bank account you choose for each hostel.</Body>
      <Button title="Add account" icon="add" onPress={() => router.push('/owner/payouts/form')} style={{ marginVertical: space.md }} />
      <Notice error={remove.error} />
      {accounts.length === 0 && (
        <Empty title="No payout account yet" icon="wallet-outline"
          body="Add a bank account to take rent online. It is verified first, usually in 1–2 working days. Until then residents pay at the office and the manager records it." />
      )}
      {accounts.map((a) => (
        <Card key={a.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Strong>{a.label}</Strong>
            <Badge label={PAYOUT_STATUS[a.kycStatus].label} tone={PAYOUT_STATUS[a.kycStatus].tone} />
          </View>
          <Body muted>{a.legalName}</Body>
          <Body>•••• {a.bankLast4} · {a.ifsc}</Body>
          <Body muted>{a.propertyIds.length ? `Used by ${a.propertyIds.map(nameOf).join(', ')}` : 'Not used by any hostel yet'}</Body>
          {!!a.kycNote && <Notice message={a.kycNote} tone="warn" />}
          {isVerifying(a.kycStatus) && <Body muted>Being verified, usually 1–2 working days. You will get a notification when it is ready.</Body>}
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            {isFixable(a.kycStatus) && (
              <Button title={a.kycStatus === 'draft' ? 'Finish setup' : 'Fix and send again'} style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/owner/payouts/form', params: { id: a.id } })} />
            )}
            <Button title="Remove" variant="secondary" loading={remove.busy} onPress={() => confirmRemove(a)} style={{ flex: 1 }} />
          </View>
        </Card>
      ))}

      <Section title="Which account each hostel uses">
        <Notice error={assign.error} />
        {props.loading ? <Loading /> : props.error ? <ErrorState error={props.error} onRetry={props.refetch} /> : (props.data ?? []).length === 0 ? <Body muted>Add a property first.</Body> : (
          <Card>
            {(props.data ?? []).map((p) => {
              const current = accounts.find((a) => a.propertyIds.includes(p.id));
              return (
                <Select<string> key={p.id} label={p.name} value={current?.id ?? OFF} disabled={assign.busy}
                  onChange={(v) => { if (v !== (current?.id ?? OFF)) void assign.run(p.id, v === OFF ? null : v); }}
                  hint={current && current.kycStatus !== 'active' ? 'Residents can pay online once this account is verified.' : undefined}
                  options={[{ value: OFF, label: 'Online rent off (pay at the office)' },
                    ...accounts.map((a) => ({ value: a.id, label: a.label, hint: PAYOUT_STATUS[a.kycStatus].label }))]} />
              );
            })}
          </Card>
        )}
      </Section>
    </Screen>
  );
}
