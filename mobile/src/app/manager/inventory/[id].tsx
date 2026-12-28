import { useLocalSearchParams } from 'expo-router';
import { InventoryHistory } from '@/features/InventoryHistory';

export default function ManagerItemHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <InventoryHistory id={id} />;
}
