import { useLocalSearchParams } from 'expo-router';
import { StaffBoard } from '@/features/StaffBoard';

export default function OwnerStaff() {
  const { propertyId } = useLocalSearchParams<{ propertyId?: string }>();
  return <StaffBoard propertyId={propertyId} />;
}
