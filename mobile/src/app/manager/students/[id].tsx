import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { toApiError } from '@/api/errors';
import { documents, students } from '@/api/services';
import { Badge, Body, Button, Card, ErrorState, Field, Loading, Notice, Row, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { DocumentRecord } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';
import { date, humanize, inr, period } from '@/lib/format';
import { DOCUMENT_LABELS, METHOD_LABELS } from '@/lib/labels';

/** Resident card for a manager on the move: read-only, apart from reviewing documents. Editing is on the web. */
export default function Resident() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useApi(['students', id], () => students.get(id));
  if (d.loading) return <Loading />;
  if (d.error || !d.data) return <Screen><ErrorState error={d.error} onRetry={d.refetch} /></Screen>;
  const { student: s, charges, payments } = d.data;
  const due = charges.filter((c) => c.balance > 0);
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
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
          <Button title="Call" icon="call-outline" variant="secondary" onPress={() => call(s.phone)} style={{ flex: 1 }} />
          {!!s.guardianPhone && <Button title="Guardian" icon="call-outline" variant="secondary" onPress={() => call(s.guardianPhone)} style={{ flex: 1 }} />}
        </View>
      </Card>

      <Section title="Emergency">
        <Card>
          <Row title={`${s.emergencyName || '—'} · ${s.emergencyPhone || '—'}`} subtitle={`Blood group ${s.bloodGroup || '—'}`} icon="medkit-outline"
            onPress={s.emergencyPhone ? () => call(s.emergencyPhone) : undefined} />
          <Row title={`${s.guardianName} (${s.guardianRelation})`} subtitle={s.guardianPhone} icon="people-outline" />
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
      </Section>

      <Section title="Payments">
        {payments.length === 0 ? <Body muted>No payments yet.</Body> : (
          <Card>
            {[...payments].sort((a, b) => b.paidOn.localeCompare(a.paidOn)).slice(0, 12).map((p) => (
              <Row key={p.id} title={`${inr(p.amount)} · ${METHOD_LABELS[p.method] ?? p.method}`} subtitle={`${date(p.paidOn)} · ${p.receiptNo}`} />
            ))}
          </Card>
        )}
      </Section>

      <Documents studentId={s.id} />
    </Screen>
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
