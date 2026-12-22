import { useState } from 'react';
import { View } from 'react-native';
import { payments, properties } from '@/api/services';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Loading, Screen, Section, Stat, StatGrid, Strong } from '@/components/ui';
import { useApi } from '@/hooks/api';
import { date, humanize, inr, period } from '@/lib/format';
import { METHOD_LABELS } from '@/lib/labels';

type Tab = 'overdue' | 'payments' | 'refunds';

const PAGE_SIZE = 50;

/** Owner money view: read-only on the phone. Issuing refunds and changing charges are on the web. */
export default function OwnerFinance() {
  const [propertyId, setPropertyId] = useState<string>('all');
  const [tab, setTab] = useState<Tab>('overdue');
  const [shown, setShown] = useState(PAGE_SIZE);
  const props = useApi(['properties'], () => properties.list());
  const changeProperty = (id: string) => { setPropertyId(id); setShown(PAGE_SIZE); };
  const filter = propertyId === 'all' ? {} : { propertyId };
  const summary = useApi(['payments', 'summary', propertyId], () => payments.summary(filter));
  const overdue = useApi(['charges', 'overdue', propertyId], () => payments.listCharges({ ...filter, status: 'overdue' }), { enabled: tab === 'overdue' });
  // Refund rows carry no student name, so they are matched to payments by paymentId.
  const needPayments = tab === 'payments' || tab === 'refunds';
  const recent = useApi(['payments', 'list', propertyId], () => payments.listPayments(filter), { enabled: needPayments });
  const refunds = useApi(['refunds', propertyId], () => payments.listRefunds(filter), { enabled: tab === 'refunds' });
  const paymentById = new Map((recent.data ?? []).map((p) => [p.id, p]));

  return (
    <Screen onRefresh={() => { summary.refetch(); overdue.refetch(); recent.refetch(); refunds.refetch(); }} refreshing={summary.refreshing}>
      {(props.data ?? []).length > 1 && (
        <Chips<string> value={propertyId} onChange={changeProperty}
          options={[{ value: 'all', label: 'All properties' }, ...(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      {summary.error ? <ErrorState error={summary.error} onRetry={summary.refetch} /> : summary.data && (
        <StatGrid>
          <Stat label="Expected" value={inr(summary.data.expected)} />
          <Stat label="Collected" value={inr(summary.data.collected)} tone="good" />
          <Stat label={`Pending (${summary.data.pendingCount})`} value={inr(summary.data.pending)} tone="warn" />
          <Stat label={`Overdue (${summary.data.overdueCount})`} value={inr(summary.data.overdue)} tone={summary.data.overdue ? 'bad' : undefined} />
        </StatGrid>
      )}

      <Section title="Details">
        <Chips<Tab> value={tab} onChange={setTab} options={[{ value: 'overdue', label: 'Overdue' }, { value: 'payments', label: 'Payments' }, { value: 'refunds', label: 'Refunds' }]} />
        {tab === 'overdue' ? (
          overdue.loading ? <Loading /> : overdue.error ? <ErrorState error={overdue.error} onRetry={overdue.refetch} /> : (overdue.data ?? []).length === 0 ? (
            <Empty title="Nothing overdue" icon="checkmark-circle-outline" />
          ) : (overdue.data ?? []).map((c) => (
            <Card key={c.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Strong>{c.studentName}</Strong>
                <Strong>{inr(c.balance)}</Strong>
              </View>
              <Body muted>{c.propertyName}{c.roomNumber ? ` · Room ${c.roomNumber}` : ''} · {humanize(c.kind ?? 'rent')} {period(c.period)} · due {date(c.dueDate)}</Body>
            </Card>
          ))
        ) : tab === 'refunds' ? (
          refunds.loading || recent.loading ? <Loading /> : refunds.error ? <ErrorState error={refunds.error} onRetry={refunds.refetch} /> : (refunds.data ?? []).length === 0 ? (
            <Empty title="No refunds" />
          ) : (refunds.data ?? []).map((r) => {
            const pay = paymentById.get(r.paymentId);
            return (
              <Card key={r.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Strong>{pay?.studentName ?? r.refundNo}</Strong>
                  <Strong>{inr(r.amount)}</Strong>
                </View>
                <Body muted>{pay ? `${pay.propertyName} · ` : ''}{r.refundNo} · {date(r.createdAt)}</Body>
                <Body>{r.reason}</Body>
                <Badge label={r.status} />
              </Card>
            );
          })
        ) : (
          recent.loading ? <Loading /> : recent.error ? <ErrorState error={recent.error} onRetry={recent.refetch} /> : (recent.data ?? []).length === 0 ? (
            <Empty title="No payments yet" />
          ) : (
            <>
              <Body muted>Showing {Math.min(shown, recent.data?.length ?? 0)} of {recent.data?.length ?? 0}</Body>
              {(recent.data ?? []).slice(0, shown).map((p) => (
                <Card key={p.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Strong>{p.studentName}</Strong>
                    <Strong>{inr(p.amount)}</Strong>
                  </View>
                  <Body muted>{p.propertyName} · {METHOD_LABELS[p.method] ?? p.method} · {date(p.paidOn)}</Body>
                  {p.status === 'simulated' && <Badge label="Test payment" tone="warn" />}
                </Card>
              ))}
              {(recent.data?.length ?? 0) > shown && (
                <Button title="Load more" variant="secondary" onPress={() => setShown((n) => n + PAGE_SIZE)} />
              )}
            </>
          )
        )}
      </Section>
    </Screen>
  );
}
