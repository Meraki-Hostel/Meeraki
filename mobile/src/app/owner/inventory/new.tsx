import { useLocalSearchParams } from 'expo-router';
import { InventoryItemForm } from '@/features/InventoryItemForm';

export default function OwnerNewItem() {
  const { propertyId } = useLocalSearchParams<{ propertyId?: string }>();
  return <InventoryItemForm propertyId={propertyId} />;
}
