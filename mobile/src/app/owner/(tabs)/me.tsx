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
        { title: 'Events', icon: 'calendar-outline', href: '/owner/events' },
        { title: 'Inventory', icon: 'cube-outline', href: '/owner/inventory', subtitle: lowCount ? `${lowCount} running low` : undefined },
      ]}
      webNote="Properties, payout accounts, plans and settings"
    />
  );
}
