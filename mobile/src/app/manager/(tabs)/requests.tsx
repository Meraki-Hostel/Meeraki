import { View } from 'react-native';
import { Chips, Screen } from '@/components/ui';
import { space } from '@/components/theme';
import { ComplaintQueue } from '@/features/ComplaintQueue';
import { LeaveQueue } from '@/features/LeaveQueue';
import { VisitorQueue } from '@/features/VisitorQueue';
import { useTab } from '@/hooks/useTab';

const TABS = ['complaints', 'leave', 'visitors'] as const;
type Tab = (typeof TABS)[number];

export default function ManagerRequests() {
  const [tab, setTab] = useTab<Tab>(TABS);
  return (
    <Screen padded={false}>
      <View style={{ padding: space.lg, paddingBottom: 0 }}>
        <Chips<Tab> value={tab} onChange={setTab}
          options={[{ value: 'complaints', label: 'Complaints' }, { value: 'leave', label: 'Leave' }, { value: 'visitors', label: 'Visitors' }]} />
      </View>
      <View style={{ paddingHorizontal: space.lg }}>
        {tab === 'complaints' && <ComplaintQueue basePath="/manager/complaints" />}
        {tab === 'leave' && <LeaveQueue />}
        {tab === 'visitors' && <VisitorQueue />}
      </View>
    </Screen>
  );
}
