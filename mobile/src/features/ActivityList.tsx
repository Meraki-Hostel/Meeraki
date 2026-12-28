import { useRouter } from 'expo-router';
import { useState } from 'react';
import { activity } from '@/api/services';
import { useUser } from '@/auth/session';
import { Select } from '@/components/Select';
import { Button, Card, Chips, Empty, ErrorState, Loading, Row, type IconName } from '@/components/ui';
import type { ActivityCategory } from '@/contract/domain';
import { useApi } from '@/hooks/api';
import { ago, humanize } from '@/lib/format';
import { ACTIVITY_CATEGORIES } from '@/lib/labels';
import { NOTIFICATIONS_ROUTE, appRouteFor } from '@/lib/links';

const ICON: Record<ActivityCategory, IconName> = {
  student: 'person-outline', payment: 'cash-outline', complaint: 'chatbubble-ellipses-outline', leave: 'airplane-outline', visitor: 'people-outline',
  maintenance: 'hammer-outline', inventory: 'cube-outline', announcement: 'megaphone-outline', event: 'calendar-outline', room: 'bed-outline',
  property: 'business-outline', staff: 'id-card-outline', settings: 'settings-outline', feedback: 'star-outline',
};
const STEP = 50;

/** Who did what, newest first. Entries open the screen they are about when this role has one. */
export function ActivityList({ propertyId, properties = [] }: { propertyId?: string; properties?: { id: string; name: string }[] }) {
  const router = useRouter();
  const { role } = useUser();
  const [category, setCategory] = useState<ActivityCategory | ''>('');
  const [hostel, setHostel] = useState('');
  const [limit, setLimit] = useState(STEP);
  const where = propertyId ?? hostel;
  const list = useApi(['activity', where || 'all', category || 'all', limit], () => activity.list({ propertyId: where || undefined, category: category || undefined, limit }));
  const rows = list.data ?? [];

  return (
    <>
      {properties.length > 1 && (
        <Chips<string> value={hostel} onChange={setHostel} options={[{ value: '', label: 'All properties' }, ...properties.map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      <Select<ActivityCategory | ''> label="Show" value={category} onChange={setCategory} options={[{ value: '', label: 'Everything' }, ...ACTIVITY_CATEGORIES]} />
      {list.loading ? <Loading /> : list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : rows.length === 0 ? (
        <Empty title="No activity yet" icon="time-outline" />
      ) : (
        <>
          <Card>
            {rows.map((a) => {
              const to = appRouteFor(a.link, role);
              return (
                <Row key={a.id} title={a.message} icon={ICON[a.category] ?? 'time-outline'}
                  subtitle={`${a.actorName} (${humanize(a.actorRole)}) · ${ago(a.createdAt)}${!propertyId && role === 'owner' && a.propertyName ? ` · ${a.propertyName}` : ''}`}
                  onPress={to !== NOTIFICATIONS_ROUTE ? () => router.push(to as never) : undefined} />
              );
            })}
          </Card>
          {rows.length === limit && <Button title="Show older" variant="secondary" onPress={() => setLimit(limit + STEP)} />}
        </>
      )}
    </>
  );
}
