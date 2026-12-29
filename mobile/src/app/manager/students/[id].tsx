import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { toApiError } from '@/api/errors';
import { documents, rooms, students } from '@/api/services';
import { Badge, Body, Button, Card, ErrorState, Field, Loading, Notice, Row, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { DocumentRecord, StudentStatus } from '@/contract/domain';
import type { StudentDetail, StudentListItem } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { date, humanize, inr, period } from '@/lib/format';
import { DOCUMENT_LABELS, METHOD_LABELS } from '@/lib/labels';
import { useReceipt } from '@/features/useReceipt';

/** Everything about one resident: contacts, bed, status, dues, payments, documents and requests. */
export default function Resident() {
  const router = useRouter();
  const receipt = useReceipt();
  const [allPayments, setAllPayments] = useState(false);
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useApi(['students', id], () => students.get(id));
  if (d.loading) return <Loading />;
  if (d.error || !d.data) return <Screen><ErrorState error={d.error} onRetry={d.refetch} /></Screen>;
  const { student: s, charges, payments } = d.data;
  const due = charges.filter((c) => c.balance > 0);
  const settled = charges.filter((c) => c.balance <= 0);
  const paid = [...payments].sort((a, b) => b.paidOn.localeCompare(a.paidOn));
  const call = (n: string) => { void Linking.openURL(`tel:${n}`); };

  return (
    <Screen onRefresh={d.refetch} refreshing={d.refreshing}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Strong>{s.name}</Strong>
          <Badge label={s.status} />
        </View>
        <Body muted>{s.studentCode} · {s.roomNumber ? `Room ${s.roomNumber}${s.bedLabel ? `-${s.bedLabel}` : ''}` : 'No bed'} · {s.propertyName}</Body>
        <Body muted>{s.college}, {s.course} (year {s.year}) · joined {date(s.joinedOn)}</Body>
        <Body muted>{inr(s.monthlyRent)} a month · {s.phone}</Body>
        <Body muted>{s.email}</Body>
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
          <Button title="Call" icon="call-outline" variant="secondary" onPress={() => call(s.phone)} style={{ flex: 1 }} />
          {!!s.guardianPhone && <Button title="Guardian" icon="call-outline" variant="secondary" onPress={() => call(s.guardianPhone)} style={{ flex: 1 }} />}
        </View>
      </Card>

      <Manage s={s} />

      <Section title="Emergency">
        <Card>
          <Row title={`${s.emergencyName || '—'} · ${s.emergencyPhone || '—'}`} subtitle={`Blood group ${s.bloodGroup || '—'}`} icon="medkit-outline"
            onPress={s.emergencyPhone ? () => call(s.emergencyPhone) : undefined} />
          <Row title={`${s.guardianName} (${s.guardianRelation})`} subtitle={s.guardianPhone} icon="people-outline" />
          <Row title="Home address" subtitle={s.address || '—'} icon="home-outline" />
          <Row title={`Born ${s.dob ? date(s.dob) : '—'}`} subtitle={humanize(s.gender)} icon="person-outline" />
        </Card>
      </Section>

      <Section title={`Dues · ${inr(due.reduce((a, c) => a + c.balance, 0))}`}>
        {due.length === 0 ? <Body muted>Nothing due.</Body> : due.map((c) => (
          <Card key={c.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Strong>{inr(c.balance)} · {humanize(c.kind ?? 'rent')} {period(c.period)}</Strong>
              <Badge label={c.status} />
            </View>
            <Body muted>Due {date(c.dueDate)}</Body>
            <Button title="Record payment" icon="cash-outline" onPress={() => router.push({ pathname: '/manager/record-payment', params: { chargeId: c.id, studentId: s.id } })} style={{ marginTop: space.sm }} />
          </Card>
        ))}
        {settled.length > 0 && (
          <Card>
            {settled.map((c) => <Row key={c.id} title={`${inr(c.amount)} · ${humanize(c.kind ?? 'rent')} ${period(c.period)}`} subtitle={`Due ${date(c.dueDate)}`} right={<Badge label={c.status} />} />)}
          </Card>
        )}
      </Section>

      <Section title="Payments">
        {payments.length === 0 ? <Body muted>No payments yet.</Body> : (
          <Card>
            {(allPayments ? paid : paid.slice(0, 12)).map((p) => (
              <Row key={p.id} title={`${inr(p.amount)} · ${METHOD_LABELS[p.method] ?? p.method}`} subtitle={receipt.opening === p.id ? 'Opening the receipt…' : `${date(p.paidOn)} · ${p.receiptNo}`}
                icon="receipt-outline" onPress={() => receipt.open(p.id, p.receiptNo)} />
            ))}
            {!allPayments && paid.length > 12 && <Button title={`Show all ${paid.length}`} variant="ghost" onPress={() => setAllPayments(true)} />}
          </Card>
        )}
      </Section>

      <Documents studentId={s.id} />
      <Requests d={d.data} />
    </Screen>
  );
}

/** Edit, bed and status. A closed account can only be looked at. */
function Manage({ s }: { s: StudentListItem }) {
  const router = useRouter();
  const status = useAction(students.setStatus);
  const vacate = useAction(rooms.vacateBed);
  if (s.closedAt) return <Notice tone="neutral" message="This account was closed. Personal data was removed and it can no longer be changed." />;
  const gone = s.status === 'moved_out';
  const place = s.roomNumber ? `Room ${s.roomNumber}, bed ${s.bedLabel}` : null;

  function change(to: StudentStatus, title: string, body: string, destructive = false) {
    Alert.alert(title, body, [{ text: 'Cancel', style: 'cancel' }, { text: 'Confirm', style: destructive ? 'destructive' : 'default', onPress: () => { void status.run(s.id, to); } }]);
  }

  return (
    <Section title="Manage">
      <Notice error={status.error ?? vacate.error} />
      <Card>
        <Row title="Edit details" icon="create-outline" onPress={() => router.push({ pathname: '/manager/students/form', params: { id: s.id } })} />
        {!gone && <Row title={s.bedId ? 'Move to another bed' : 'Allot a bed'} subtitle={place ? `Now in ${place}` : 'Waiting for a bed'} icon="bed-outline" onPress={() => router.push({ pathname: '/manager/students/bed', params: { id: s.id } })} />}
        {!gone && !!s.bedId && (
          <Row title="Vacate bed" subtitle="They stay a resident and wait for a new bed" icon="remove-circle-outline"
            onPress={() => Alert.alert(`Vacate ${s.name}'s bed?`, `${place ?? 'The bed'} becomes free. Their dues do not change.`, [
              { text: 'Cancel', style: 'cancel' }, { text: 'Vacate bed', style: 'destructive', onPress: () => { void vacate.run(s.id); } },
            ])} />
        )}
        {s.status === 'active' && <Row title="Put on notice" icon="time-outline" onPress={() => change('notice', `Put ${s.name} on notice?`, 'They keep their bed until they move out.')} />}
        {(s.status === 'notice' || gone) && <Row title="Mark active" icon="checkmark-circle-outline" onPress={() => change('active', `Mark ${s.name} active?`, gone ? 'They will need a bed again.' : 'The notice is withdrawn.')} />}
        {!gone && (
          <Row title="Mark moved out" subtitle={s.balance > 0 ? `${inr(s.balance)} has to be collected first` : undefined} icon="exit-outline"
            onPress={() => change('moved_out', `Mark ${s.name} as moved out?`, place ? `${place} becomes free for someone else. Their payment history stays.` : 'Their payment history stays.', true)} />
        )}
      </Card>
    </Section>
  );
}

/** Complaints, leave and visitors, newest first. */
function Requests({ d }: { d: StudentDetail }) {
  const router = useRouter();
  const complaints = d.complaints ?? [];
  const leaves = d.leaves ?? [];
  const visits = d.visitors ?? [];
  if (!complaints.length && !leaves.length && !visits.length) return null;
  return (
    <Section title="Requests">
      <Card>
        {complaints.map((c) => <Row key={c.id} title={c.title} subtitle={`${c.ticketNo} · ${date(c.createdAt)}`} icon="chatbubble-outline" right={<Badge label={c.status} />} onPress={() => router.push(`/manager/complaints/${c.id}`)} />)}
        {leaves.map((l) => <Row key={l.id} title={`Leave, ${date(l.from)} to ${date(l.to)}`} subtitle={l.destination} icon="airplane-outline" right={<Badge label={l.status} />} />)}
        {visits.map((v) => <Row key={v.id} title={`${v.visitorName} (${v.relation})`} subtitle={`Visit on ${date(v.visitDate)}`} icon="people-outline" right={<Badge label={v.status} />} />)}
      </Card>
    </Section>
  );
}

function Documents({ studentId }: { studentId: string }) {
  const list = useApi(['documents', 'student', studentId], () => documents.forStudent(studentId));
  const rows = list.data ?? [];
  const waiting = rows.filter((d) => d.status === 'uploaded').length;
  return (
    <Section title={waiting ? `Documents · ${waiting} to review` : 'Documents'}>
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Body muted>No documents requested.</Body>
      ) : rows.map((d) => <DocumentCard key={d.id} d={d} />)}
    </Section>
  );
}

function DocumentCard({ d }: { d: DocumentRecord }) {
  const review = useAction(documents.review);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');

  async function view() {
    try { await WebBrowser.openBrowserAsync(await documents.fileUrl(d.id)); }
    catch (e) { Alert.alert('Document', toApiError(e).message); }
  }

  function reject() {
    // The API needs a reason; it is sent to the resident with the rejection.
    if (!note.trim()) { review.setFieldErrors({ note: 'Tell the resident what is wrong with the file' }); return; }
    void review.run(d.id, 'rejected', note.trim());
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Strong>{DOCUMENT_LABELS[d.type] ?? d.type}</Strong>
        <Badge label={d.status} />
      </View>
      {d.fileName && <Body muted>{d.fileName}{d.uploadedAt ? ` · ${date(d.uploadedAt)}` : ''}</Body>}
      {!!d.note && d.status !== 'uploaded' && <Body>Note: {d.note}</Body>}
      <Notice error={review.error} />
      {d.status !== 'missing' && !rejecting && (
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
          <Button title="View" icon="eye-outline" variant="secondary" onPress={() => { void view(); }} style={{ flex: 1 }} />
          {d.status === 'uploaded' && (
            <>
              <Button title="Reject" variant="secondary" onPress={() => setRejecting(true)} disabled={review.busy} style={{ flex: 1 }} />
              <Button title="Verify" onPress={() => { void review.run(d.id, 'verified'); }} loading={review.busy} style={{ flex: 1 }} />
            </>
          )}
        </View>
      )}
      {d.status === 'uploaded' && rejecting && (
        <View style={{ marginTop: space.sm }}>
          <Field label="Reason (sent to the resident)" value={note} onChangeText={setNote} error={review.fieldErrors.note}
            placeholder="e.g. Photo is blurry, please upload a clearer one" multiline maxLength={300} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Back" variant="secondary" onPress={() => { setRejecting(false); review.reset(); }} style={{ flex: 1 }} />
            <Button title="Reject" variant="danger" onPress={reject} loading={review.busy} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </Card>
  );
}
