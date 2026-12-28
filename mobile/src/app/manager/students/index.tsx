import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { students } from '@/api/services';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Row, Screen } from '@/components/ui';
import type { StudentStatus } from '@/contract/domain';
import { space } from '@/components/theme';
import { ExportButton } from '@/features/ExportButton';
import { useApi } from '@/hooks/api';
import { inr } from '@/lib/format';
import { STUDENT_STATUSES } from '@/lib/labels';

export default function Residents() {
  const router = useRouter();
  const { status: given } = useLocalSearchParams<{ status?: string }>();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StudentStatus | ''>(given === 'all' ? '' : STUDENT_STATUSES.find((s) => s.value === given)?.value ?? 'active');
  const [owing, setOwing] = useState<'all' | 'due' | 'clear'>('all');
  const list = useApi(['students', status, search], () => students.list({ status: status || undefined, search: search.trim() || undefined }));
  const rows = (list.data ?? []).filter((s) => owing === 'all' || (owing === 'due') === (s.balance > 0));
  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="Admit a resident" icon="person-add-outline" onPress={() => router.push('/manager/students/form')} style={{ marginBottom: space.md }} />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name, code, phone or room" autoCorrect={false} />
      <Chips<StudentStatus | ''> value={status} onChange={setStatus}
        options={[...STUDENT_STATUSES, { value: '', label: 'All' }]} />
      <Chips<'all' | 'due' | 'clear'> value={owing} onChange={setOwing} options={[{ value: 'all', label: 'Any balance' }, { value: 'due', label: 'Owes money' }, { value: 'clear', label: 'Nothing due' }]} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title="No residents match" icon="people-outline" />
      ) : (
        <>
        <Body muted style={{ marginBottom: space.sm }}>{rows.length} {rows.length === 1 ? 'resident' : 'residents'}</Body>
        <Card>
          {rows.map((s) => (
            <Row key={s.id} title={s.name} subtitle={`${s.studentCode}${s.roomNumber ? ` · Room ${s.roomNumber}${s.bedLabel ? `-${s.bedLabel}` : ''}` : ' · no bed'} · ${s.phone}`}
              right={s.balance > 0 ? <Badge label={inr(s.balance)} tone="bad" /> : undefined}
              onPress={() => router.push(`/manager/students/${s.id}`)} />
          ))}
        </Card>
        <ExportButton name="residents" rows={rows} columns={[
          { header: 'Student ID', value: (s) => s.studentCode }, { header: 'Name', value: (s) => s.name }, { header: 'Phone', value: (s) => s.phone },
          { header: 'Email', value: (s) => s.email }, { header: 'Room', value: (s) => s.roomNumber }, { header: 'Bed', value: (s) => s.bedLabel },
          { header: 'College', value: (s) => s.college }, { header: 'Course', value: (s) => s.course }, { header: 'Status', value: (s) => s.status }, { header: 'Balance', value: (s) => s.balance },
        ]} />
        </>
      )}
    </Screen>
  );
}
