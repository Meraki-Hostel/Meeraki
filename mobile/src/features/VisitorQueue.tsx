import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { visitors } from '@/api/services';
import { Decision } from '@/components/Decision';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Notice, Stat, StatGrid, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import { useAction, useApi } from '@/hooks/api';
import { date, dateTime, humanize, todayISO } from '@/lib/format';
import { matchesText } from '@/lib/list';
import { visitorCounts } from '@/lib/requests';

type Show = 'today' | 'pending' | 'log';
const PAGE = 30;

/** The gate: who is expected and inside today, requests to approve, and the full log. */
export function VisitorQueue() {
  const router = useRouter();
  const [show, setShow] = useState<Show>('today');
  const [search, setSearch] = useState('');
  const [count, setCount] = useState(PAGE);
  const list = useApi(['visitors', 'all'], () => visitors.list());
  const decide = useAction(visitors.decide);
  const checkIn = useAction(visitors.checkIn);
  const checkOut = useAction(visitors.checkOut);
  if (list.loading) return <Loading />;
  if (list.error) return <ErrorState error={list.error} onRetry={list.refetch} />;
  const all = list.data ?? [];
  const today = todayISO();
  const n = visitorCounts(all, today);
  const rows = all.filter((v) => (show === 'log' || (show === 'pending' ? v.status === 'pending' : v.visitDate === today || v.status === 'checked_in'))
    && matchesText(search, v.visitorName, v.studentName, v.roomNumber, v.visitorPhone));

  return (
    <>
      <Button title="Log a walk-in visitor" icon="person-add-outline" variant="secondary" onPress={() => router.push('/manager/visitors/walk-in')} style={{ marginBottom: space.md }} />
      <StatGrid>
        <Stat label="Inside now" value={String(n.inside)} />
        <Stat label="Expected today" value={String(n.expected)} />
        <Stat label="To review" value={String(n.toReview)} tone={n.toReview ? 'warn' : undefined} />
        <Stat label="Visits this month" value={String(n.thisMonth)} />
      </StatGrid>
      <View style={{ height: space.md }} />
      <Chips<Show> value={show} onChange={(v) => { setShow(v); setCount(PAGE); }}
        options={[{ value: 'today', label: 'Today' }, { value: 'pending', label: `To review (${n.toReview})` }, { value: 'log', label: 'Full log' }]} />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Visitor, resident, room or phone" autoCorrect={false} />
      <Notice error={decide.error ?? checkIn.error ?? checkOut.error} message={decide.fieldErrors.reason} />
      {rows.length === 0 ? <Empty title={show === 'pending' ? 'No requests to review' : 'No visitors here'} icon="people-outline" /> : rows.slice(0, count).map((v) => (
        <Card key={v.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Strong>{v.visitorName}</Strong>
            <Badge label={v.status} />
          </View>
          <Body>{humanize(v.relation)} of {v.studentName}{v.roomNumber ? ` (Room ${v.roomNumber})` : ''}</Body>
          <Body muted>{date(v.visitDate)} {v.visitTime}{v.source === 'walk_in' ? ' · walk-in' : ''} · 📞 {v.visitorPhone}{v.purpose ? ` · ${v.purpose}` : ''}</Body>
          {!!v.checkInAt && <Body muted>In {dateTime(v.checkInAt)}{v.checkOutAt ? ` · out ${dateTime(v.checkOutAt)}` : ''}</Body>}
          {!!v.decisionReason && <Body muted>Note: {v.decisionReason}</Body>}
          {v.status === 'pending' && <Decision busy={decide.busy} onDecide={(d, r) => { void decide.run(v.id, d, r); }} />}
          {v.status === 'approved' && (v.visitDate === today
            ? <Button title="Check in" icon="log-in-outline" loading={checkIn.busy} onPress={() => { void checkIn.run(v.id); }} style={{ marginTop: space.sm }} />
            : v.visitDate > today && <Body muted>Check-in opens on {date(v.visitDate)}.</Body>)}
          {v.status === 'checked_in' && <Button title="Check out" icon="log-out-outline" variant="secondary" loading={checkOut.busy} onPress={() => { void checkOut.run(v.id); }} style={{ marginTop: space.sm }} />}
        </Card>
      ))}
      {rows.length > count && <Button title={`Show more (${rows.length - count} left)`} variant="secondary" onPress={() => setCount(count + PAGE)} />}
    </>
  );
}
