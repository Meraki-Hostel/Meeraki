import { useRouter } from 'expo-router';
import { analytics } from '@/api/services';
import { Badge, Card, Row, Screen, Section } from '@/components/ui';
import { useApi } from '@/hooks/api';

export default function ManagerOperations() {
  const router = useRouter();
  const o = useApi(['analytics', 'manager'], analytics.managerOverview);
  const count = (n?: number, tone: 'warn' | 'bad' = 'warn') => (n ? <Badge label={String(n)} tone={tone} /> : undefined);
  return (
    <Screen onRefresh={o.refetch} refreshing={o.refreshing}>
      <Card>
        <Row title="Emergency alerts" icon="warning-outline" onPress={() => router.push('/manager/emergency')} />
        <Row title="Maintenance" icon="hammer-outline" right={count(o.data?.openMaintenance)} onPress={() => router.push('/manager/maintenance')} />
        <Row title="Inventory" icon="cube-outline" right={count(o.data?.lowStock, 'bad')} onPress={() => router.push('/manager/inventory')} />
        <Row title="Announcements" icon="megaphone-outline" onPress={() => router.push('/manager/announcements')} />
        <Row title="Events" icon="calendar-outline" onPress={() => router.push('/manager/events')} />
        <Row title="Feedback" icon="star-outline" onPress={() => router.push('/manager/feedback')} />
      </Card>
      <Section title="Residents & rooms">
        <Card>
          <Row title="Residents" icon="people-outline" onPress={() => router.push('/manager/students')} />
          <Row title="Admit a resident" icon="person-add-outline" onPress={() => router.push('/manager/students/form')} />
          <Row title="Rooms & beds" icon="bed-outline" onPress={() => router.push('/manager/rooms')} />
        </Card>
      </Section>
      <Section title="Team">
        <Card>
          <Row title="Staff" icon="id-card-outline" onPress={() => router.push('/manager/staff')} />
          <Row title="Activity" subtitle="Who did what" icon="time-outline" onPress={() => router.push('/manager/activity')} />
        </Card>
      </Section>
    </Screen>
  );
}
