import { useLocalSearchParams } from 'expo-router';
import { InventoryBoard } from '@/features/InventoryBoard';

export default function OwnerInventory() {
  const { propertyId } = useLocalSearchParams<{ propertyId?: string }>();
  return <InventoryBoard propertyId={propertyId} />;
}
