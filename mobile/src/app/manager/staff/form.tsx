import { useLocalSearchParams } from 'expo-router';
import { StaffForm } from '@/features/StaffForm';

export default function ManagerStaffForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <StaffForm id={id} />;
}
