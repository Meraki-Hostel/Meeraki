import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { properties, staff } from '@/api/services';
import { useUser } from '@/auth/session';
import { Select } from '@/components/Select';
import { Badge, Body, Button, Card, Chips, Empty, ErrorState, Field, Loading, Notice, Screen, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { StaffRole, StaffStatus } from '@/contract/domain';
import type { StaffView } from '@/contract/interfaces';
import { ExportButton } from '@/features/ExportButton';
import { useAction, useApi } from '@/hooks/api';
import { date, humanize } from '@/lib/format';
import { STAFF_ROLES, STAFF_STATUSES } from '@/lib/labels';
import { matchesText } from '@/lib/list';
import { canEditStaff } from '@/lib/staff';

const ACTION: Partial<Record<StaffStatus, string>> = { active: 'Mark active', on_leave: 'On leave', inactive: 'Deactivate' };

/** The team: call, add, edit and change status. Owners see every property, managers their own. */
export function StaffBoard({ propertyId: from }: { propertyId?: string }) {
  const router = useRouter();
  const me = useUser();
  const owner = me.role === 'owner';
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<StaffRole | ''>('');
  const [status, setStatus] = useState<StaffStatus | ''>('');
  const [propertyId, setPropertyId] = useState(from ?? '');
  const [openId, setOpenId] = useState<string | null>(null);
  const props = useApi(['properties'], () => properties.list(), { enabled: owner });
  const list = useApi(['staff', propertyId || 'all'], () => staff.list(propertyId ? { propertyId } : {}));
  const change = useAction(staff.setStatus);
  const rows = (list.data ?? []).filter((m) => (!role || m.role === role) && (!status || m.status === status) && matchesText(search, m.name, m.email, m.phone));

  function changeStatus(m: StaffView, to: StaffStatus) {
    if (to !== 'inactive') { void change.run(m.id, to); return; }
    Alert.alert(`Deactivate ${m.name}?`, 'Their sign-in is turned off and they can no longer be assigned to complaints or maintenance. You can reactivate them later.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Deactivate', style: 'destructive', onPress: () => { void change.run(m.id, to); } },
    ]);
  }

  return (
    <Screen onRefresh={list.refetch} refreshing={list.refreshing}>
      <Button title="Add staff" icon="person-add-outline" onPress={() => router.push(`/${owner ? 'owner' : 'manager'}/staff/form` as never)} style={{ marginBottom: space.md }} />
      {(props.data ?? []).length > 1 && (
        <Select<string> label="Property" value={propertyId} onChange={setPropertyId}
          options={[{ value: '', label: 'All properties' }, ...(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name, phone or email" autoCorrect={false} />
      <Select<StaffRole | ''> label="Role" value={role} onChange={setRole} options={[{ value: '', label: 'All roles' }, ...STAFF_ROLES]} />
      <Chips<StaffStatus | ''> value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, ...STAFF_STATUSES, { value: 'invited', label: 'Invited' }]} />
      <Notice error={change.error} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title={list.data?.length ? 'Nobody matches' : 'No staff yet'} icon="people-outline" />
      ) : (
        <>
          {rows.map((m) => (
            <Card key={m.id} onPress={() => setOpenId(openId === m.id ? null : m.id)} accessibilityLabel={`${m.name}, ${humanize(m.role)}`}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Strong>{m.name}</Strong>
                <Badge label={m.status} />
              </View>
              <Body muted>{humanize(m.role)} · {humanize(m.shift)} shift{owner ? ` · ${m.propertyName ?? 'All properties'}` : ''}</Body>
              {openId === m.id && (
                <View style={{ marginTop: space.sm }}>
                  <Body muted>{m.phone}{m.email ? ` · ${m.email}` : ''} · joined {date(m.joinedOn)}</Body>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
                    {!!m.phone && <Button title="Call" icon="call-outline" variant="secondary" onPress={() => { void Linking.openURL(`tel:${m.phone}`); }} style={{ flexGrow: 1 }} />}
                    {!!m.email && <Button title="Email" icon="mail-outline" variant="secondary" onPress={() => { void Linking.openURL(`mailto:${m.email}`); }} style={{ flexGrow: 1 }} />}
                    {canEditStaff(me, m) && (
                      <Button title="Edit" icon="create-outline" variant="secondary" style={{ flexGrow: 1 }}
                        onPress={() => router.push({ pathname: `/${owner ? 'owner' : 'manager'}/staff/form`, params: { id: m.id } } as never)} />
                    )}
                  </View>
                  {canEditStaff(me, m) ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
                      {STAFF_STATUSES.filter((s) => s.value !== m.status).map((s) => (
                        <Button key={s.value} title={ACTION[s.value] ?? s.label} variant={s.value === 'inactive' ? 'danger' : 'secondary'} loading={change.busy}
                          onPress={() => changeStatus(m, s.value)} style={{ flexGrow: 1 }} />
                      ))}
                    </View>
                  ) : <Body muted>{m.id === me.staffId ? 'This is you. The owner keeps your staff record.' : 'Only the owner can change a manager.'}</Body>}
                </View>
              )}
            </Card>
          ))}
          <ExportButton name="staff" rows={rows} columns={[
            { header: 'Name', value: (m) => m.name }, { header: 'Role', value: (m) => m.role }, { header: 'Property', value: (m) => m.propertyName },
            { header: 'Shift', value: (m) => m.shift }, { header: 'Phone', value: (m) => m.phone }, { header: 'Email', value: (m) => m.email }, { header: 'Status', value: (m) => m.status },
          ]} />
        </>
      )}
    </Screen>
  );
}
