import { inventory } from '@/api/services';
import { MeScreen } from '@/features/MeScreen';
import { useApi } from '@/hooks/api';

export default function OwnerMe() {
  const low = useApi(['inventory', 'owner', 'low'], () => inventory.list({ lowStockOnly: true }));
  const lowCount = low.data?.length ?? 0;

  return (
    <MeScreen
      links={[
        { title: 'Staff', icon: 'people-outline', href: '/owner/staff' },
        { title: 'Analytics', icon: 'stats-chart-outline', href: '/owner/analytics' },
        { title: 'Events', icon: 'calendar-outline', href: '/owner/events' },
        { title: 'Inventory', icon: 'cube-outline', href: '/owner/inventory', subtitle: lowCount ? `${lowCount} running low` : undefined },
        { title: 'Activity', icon: 'time-outline', href: '/owner/activity', subtitle: 'Who did what, in every hostel' },
        { title: 'Payout accounts', icon: 'card-outline', href: '/owner/payouts', subtitle: 'Where online rent is paid' },
        { title: 'Plan', icon: 'pricetag-outline', href: '/owner/plans' },
        { title: 'Settings', icon: 'settings-outline', href: '/owner/settings' },
      ]}
    />
  );
}
