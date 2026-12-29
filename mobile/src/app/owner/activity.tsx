import { properties } from '@/api/services';
import { Screen } from '@/components/ui';
import { ActivityList } from '@/features/ActivityList';
import { useApi } from '@/hooks/api';

export default function OwnerActivity() {
  const props = useApi(['properties'], () => properties.list());
  return <Screen><ActivityList properties={props.data} /></Screen>;
}
