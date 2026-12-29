import { useState } from 'react';
import { View } from 'react-native';
import { leave } from '@/api/services';
import { Decision } from '@/components/Decision';
import { Badge, Body, Card, Chips, Empty, ErrorState, Field, Loading, Notice, Row, Section, Strong } from '@/components/ui';
import type { LeaveView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { date, todayISO } from '@/lib/format';
import { matchesText } from '@/lib/list';
import { leaveBoard } from '@/lib/requests';

type Show = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'all';

/** Leave to decide, everyone who is away, and past requests. */
export function LeaveQueue() {
  const [show, setShow] = useState<Show>('pending');
  const [search, setSearch] = useState('');
  const list = useApi(['leave', 'all'], () => leave.list());
  const decide = useAction(leave.decide);
  if (list.loading) return <Loading />;
  if (list.error) return <ErrorState error={list.error} onRetry={list.refetch} />;
  const all = list.data ?? [];
  const board = leaveBoard(all, todayISO());
  const rows = all.filter((l) => (show === 'all' || l.status === show) && matchesText(search, l.studentName, l.roomNumber, l.destination));

  return (
    <>
      <Chips<Show> value={show} onChange={setShow}
        options={[{ value: 'pending', label: `Pending (${all.filter((l) => l.status === 'pending').length})` }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'all', label: 'All' }]} />
      {show !== 'pending' && <Field label="Search" value={search} onChangeText={setSearch} placeholder="Resident, room or destination" autoCorrect={false} />}
      <Notice error={decide.error} message={decide.fieldErrors.reason} />
      {rows.length === 0 ? <Empty title={show === 'pending' ? 'No leave to approve' : 'Nothing here'} icon="checkmark-circle-outline" /> : rows.map((l) => (
        <Card key={l.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Strong>{l.studentName}{l.roomNumber ? ` · ${l.roomNumber}` : ''}</Strong>
            <Badge label={l.status} />
          </View>
          <Body>{date(l.from)} – {date(l.to)} · {l.destination}</Body>
          <Body muted>{l.reason} · 📞 {l.contactPhone}</Body>
          {!!l.decisionReason && <Body muted>Note: {l.decisionReason}</Body>}
          {!!l.decidedBy && <Body muted>Decided by {l.decidedBy}</Body>}
          {l.status === 'pending' && <Decision busy={decide.busy} onDecide={(d, r) => { void decide.run(l.id, d, r); }} />}
        </Card>
      ))}
      {show === 'pending' && (
        <>
          <People title="Away now" list={board.away} say={(l) => `Back ${date(l.to)}`} />
          <People title="Leaving this week" list={board.departing} say={(l) => `Leaves ${date(l.from)}`} />
          <People title="Coming back this week" list={board.returning} say={(l) => `Back ${date(l.to)}`} />
        </>
      )}
    </>
  );
}

function People({ title, list, say }: { title: string; list: LeaveView[]; say: (l: LeaveView) => string }) {
  if (!list.length) return null;
  return (
    <Section title={`${title} (${list.length})`}>
      <Card>{list.map((l) => <Row key={l.id} title={`${l.studentName}${l.roomNumber ? ` · Room ${l.roomNumber}` : ''}`} subtitle={`${say(l)} · ${l.destination} · ${l.contactPhone}`} />)}</Card>
    </Section>
  );
}
