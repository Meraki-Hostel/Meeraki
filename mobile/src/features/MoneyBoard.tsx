import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { payments, properties } from '@/api/services';
import { useUser } from '@/auth/session';
import { DateField } from '@/components/DateField';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Notice, Screen, Section, Stat, StatGrid, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { PaymentMethod } from '@/contract/domain';
import { ExportButton } from '@/features/ExportButton';
import { useReceipt } from '@/features/useReceipt';
import { useAction, useApi } from '@/hooks/api';
import { DUE_FILTERS, sortDues, matchesDue, type DueFilter } from '@/lib/dues';
import { date, humanize, inr, isISODate, period, todayISO } from '@/lib/format';
import { METHOD_LABELS, RECORD_METHODS } from '@/lib/labels';
import { matchesText, recentPeriods } from '@/lib/list';

type Tab = 'dues' | 'payments' | 'refunds';
const PAGE = 50;
const ALL = 'all';

/** Dues, payments and receipts. Owners see every property and refunds; managers also record rent. */
export function MoneyBoard() {
  const router = useRouter();
  const owner = useUser().role === 'owner';
  const months = recentPeriods(12, todayISO());
  const [propertyId, setPropertyId] = useState(ALL);
  const [month, setMonth] = useState(ALL);
  const [tab, setTab] = useState<Tab>('dues');
  const props = useApi(['properties'], () => properties.list(), { enabled: owner });
  const where = propertyId === ALL ? {} : { propertyId };
  // The totals need one month: the chosen one, or this month while every month's dues are listed.
  const totalsFor = month === ALL ? months[0] : month;
  const totals = useApi(['payments', 'summary', propertyId, totalsFor], () => payments.summary({ ...where, period: totalsFor }));

  return (
    <Screen onRefresh={totals.refetch} refreshing={totals.refreshing}>
      {!owner && <Button title="Record a payment" icon="cash-outline" onPress={() => router.push('/manager/record-payment')} style={{ marginBottom: space.md }} />}
      {(props.data ?? []).length > 1 && (
        <Select<string> label="Property" value={propertyId} onChange={setPropertyId}
          options={[{ value: ALL, label: 'All properties' }, ...(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      <Section title={`Rent · ${period(totalsFor)}`}>
        {totals.loading ? <Loading /> : totals.error || !totals.data ? <ErrorState error={totals.error} onRetry={totals.refetch} /> : (
          <StatGrid>
            <Stat label="Expected" value={inr(totals.data.expected)} />
            <Stat label={`Collected (${totals.data.collectionPct}%)`} value={inr(totals.data.collected)} tone="good" />
            <Stat label={`Due, not late (${totals.data.pendingCount})`} value={inr(totals.data.pending)} tone={totals.data.pending ? 'warn' : undefined} />
            <Stat label={`Overdue (${totals.data.overdueCount})`} value={inr(totals.data.overdue)} tone={totals.data.overdue ? 'bad' : undefined} />
          </StatGrid>
        )}
      </Section>

      <Section title="Ledger">
        <Chips<Tab> value={tab} onChange={setTab}
          options={[{ value: 'dues', label: 'Dues' }, { value: 'payments', label: 'Payments' }, ...(owner ? [{ value: 'refunds' as const, label: 'Refunds' }] : [])]} />
        {tab === 'dues' && <Dues key={propertyId} where={where} month={month} months={months} onMonth={setMonth} owner={owner} />}
        {tab === 'payments' && <Payments key={propertyId} where={where} owner={owner} />}
        {tab === 'refunds' && <Refunds where={where} />}
      </Section>
    </Screen>
  );
}

type Where = { propertyId?: string };

function Dues({ where, month, months, onMonth, owner }: { where: Where; month: string; months: string[]; onMonth: (m: string) => void; owner: boolean }) {
  const router = useRouter();
  const [show, setShow] = useState<DueFilter>('unpaid');
  const [search, setSearch] = useState('');
  const [count, setCount] = useState(PAGE);
  const list = useApi(['charges', where.propertyId ?? ALL, month], () => payments.listCharges({ ...where, period: month === ALL ? undefined : month }));
  const remind = useAction(payments.sendReminders);
  const rows = sortDues((list.data ?? []).filter((c) => matchesDue(c, show) && matchesText(search, c.studentName, c.studentCode, c.roomNumber)));
  const unpaid = rows.filter((c) => c.balance > 0);

  function remindAll() {
    const people = new Set(unpaid.map((c) => c.studentId)).size;
    Alert.alert(`Remind ${people} resident${people === 1 ? '' : 's'}?`, 'Each gets a reminder in the app and as a push notification on their phone. No SMS or email is sent.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Send', onPress: () => { void remind.run(unpaid.map((c) => c.id)); } },
    ]);
  }

  return (
    <>
      <Select<string> label="Month" value={month} onChange={onMonth} options={[{ value: ALL, label: 'All months' }, ...months.map((m) => ({ value: m, label: period(m) }))]} />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Resident, ID or room" autoCorrect={false} />
      <Chips<DueFilter> value={show} onChange={(v) => { setShow(v); setCount(PAGE); }} options={DUE_FILTERS} />
      {remind.done && <Notice message={`Reminder sent for ${remind.result} due${remind.result === 1 ? '' : 's'}.`} tone="good" />}
      <Notice error={remind.error} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title={show === 'unpaid' ? 'Everything is paid' : 'No dues match'} icon="checkmark-circle-outline" />
      ) : (
        <>
          <Body muted style={{ marginBottom: space.sm }}>{rows.length} {rows.length === 1 ? 'due' : 'dues'} · {inr(unpaid.reduce((a, c) => a + c.balance, 0))} to collect</Body>
          {unpaid.length > 0 && <Button title={`Remind all (${unpaid.length})`} icon="notifications-outline" variant="secondary" onPress={remindAll} loading={remind.busy} style={{ marginBottom: space.md }} />}
          {rows.slice(0, count).map((c) => (
            <Card key={c.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                <Strong>{c.studentName}</Strong>
                <Badge label={c.status} />
              </View>
              <Body>{c.balance > 0 ? `${inr(c.balance)} due` : `${inr(c.amount)} paid`} · {humanize(c.kind ?? 'rent')} {period(c.period)}</Body>
              <Body muted>{owner ? `${c.propertyName} · ` : ''}{c.studentCode}{c.roomNumber ? ` · Room ${c.roomNumber}` : ''} · due {date(c.dueDate)}{c.paid > 0 && c.balance > 0 ? ` · ${inr(c.paid)} of ${inr(c.amount)} paid` : ''}</Body>
              {c.balance > 0 && (
                <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
                  <Button title="Remind" icon="notifications-outline" variant="secondary" loading={remind.busy} onPress={() => { void remind.run([c.id]); }} style={{ flex: 1 }} />
                  {!owner && (
                    <Button title="Record payment" style={{ flex: 1 }}
                      onPress={() => router.push({ pathname: '/manager/record-payment', params: { chargeId: c.id, studentId: c.studentId } })} />
                  )}
                </View>
              )}
            </Card>
          ))}
          {rows.length > count && <Button title={`Show more (${rows.length - count} left)`} variant="secondary" onPress={() => setCount(count + PAGE)} />}
          <ExportButton name={`dues-${month}`} rows={rows} columns={[
            { header: 'Resident', value: (c) => c.studentName }, { header: 'Property', value: (c) => c.propertyName }, { header: 'Room', value: (c) => c.roomNumber },
            { header: 'Period', value: (c) => c.period }, { header: 'Due date', value: (c) => c.dueDate }, { header: 'Amount', value: (c) => c.amount },
            { header: 'Paid', value: (c) => c.paid }, { header: 'Balance', value: (c) => c.balance }, { header: 'Status', value: (c) => c.status },
          ]} />
        </>
      )}
    </>
  );
}

function Payments({ where, owner }: { where: Where; owner: boolean }) {
  const receipt = useReceipt();
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [search, setSearch] = useState('');
  const [dates, setDates] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [count, setCount] = useState(PAGE);
  // A half-typed date is ignored rather than sent.
  const range = { from: dates && isISODate(from) ? from : undefined, to: dates && isISODate(to) ? to : undefined };
  const list = useApi(['payments', 'list', where.propertyId ?? ALL, method, range.from ?? '', range.to ?? ''], () => payments.listPayments({ ...where, method: method || undefined, ...range }));
  const rows = (list.data ?? []).filter((p) => matchesText(search, p.studentName, p.receiptNo, p.reference, p.studentCode)).sort((a, b) => b.paidOn.localeCompare(a.paidOn));

  return (
    <>
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Resident, receipt or UTR" autoCorrect={false} />
      <Chips<PaymentMethod | ''> value={method} onChange={setMethod} options={[{ value: '', label: 'All' }, ...RECORD_METHODS]} />
      {dates ? (
        <>
          <DateField label="From" value={from} onChange={setFrom} from={-30} shortcuts={[0, 23, 30]} />
          <DateField label="To" value={to} onChange={setTo} />
          <Button title="Clear dates" variant="ghost" onPress={() => { setDates(false); setFrom(''); setTo(''); }} />
        </>
      ) : <Button title="Choose dates" icon="calendar-outline" variant="ghost" onPress={() => setDates(true)} style={{ marginBottom: space.sm }} />}
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? <Empty title="No payments match" icon="receipt-outline" /> : (
        <>
          <Body muted style={{ marginBottom: space.sm }}>{rows.length} {rows.length === 1 ? 'payment' : 'payments'} · {inr(rows.reduce((a, p) => a + p.amount, 0))}</Body>
          {rows.slice(0, count).map((p) => (
            <Card key={p.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
                <Strong>{p.studentName}</Strong>
                <Strong>{inr(p.amount)}</Strong>
              </View>
              <Body muted>{owner ? `${p.propertyName} · ` : ''}{METHOD_LABELS[p.method] ?? p.method} · {date(p.paidOn)} · {p.receiptNo}</Body>
              {!!p.reference && <Body muted>Ref {p.reference}</Body>}
              {p.status === 'simulated' && <Badge label="Test payment" tone="warn" />}
              <Button title="Receipt" icon="download-outline" variant="secondary" loading={receipt.opening === p.id} onPress={() => receipt.open(p.id, p.receiptNo)} style={{ marginTop: space.sm }} />
            </Card>
          ))}
          {rows.length > count && <Button title={`Show more (${rows.length - count} left)`} variant="secondary" onPress={() => setCount(count + PAGE)} />}
          <ExportButton name="payments" rows={rows} columns={[
            { header: 'Receipt', value: (p) => p.receiptNo }, { header: 'Resident', value: (p) => p.studentName }, { header: 'Property', value: (p) => p.propertyName },
            { header: 'Paid on', value: (p) => p.paidOn }, { header: 'Method', value: (p) => p.method }, { header: 'Reference', value: (p) => p.reference }, { header: 'Amount', value: (p) => p.amount },
          ]} />
        </>
      )}
    </>
  );
}

function Refunds({ where }: { where: Where }) {
  const refunds = useApi(['refunds', where.propertyId ?? ALL], () => payments.listRefunds(where));
  // Refund rows carry no resident name, so they are matched to payments by paymentId.
  const paid = useApi(['payments', 'list', where.propertyId ?? ALL, '', '', ''], () => payments.listPayments(where));
  const byId = new Map((paid.data ?? []).map((p) => [p.id, p]));
  if (refunds.loading || paid.loading) return <Loading />;
  if (refunds.error) return <ErrorState error={refunds.error} onRetry={refunds.refetch} />;
  if (!refunds.data?.length) return <Empty title="No refunds" icon="receipt-outline" />;
  return refunds.data.map((r) => {
    const p = byId.get(r.paymentId);
    return (
      <Card key={r.id}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
          <Strong>{p?.studentName ?? r.refundNo}</Strong>
          <Strong>{inr(r.amount)}</Strong>
        </View>
        <Body muted>{p ? `${p.propertyName} · ` : ''}{r.refundNo} · {date(r.createdAt)}</Body>
        <Body>{r.reason}</Body>
        <Badge label={r.status} />
      </Card>
    );
  });
}
