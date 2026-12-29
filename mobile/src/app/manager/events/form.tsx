import { useLocalSearchParams } from 'expo-router';
import { EventForm } from '@/features/EventForm';

export default function ManagerEventForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <EventForm id={id} />;
}
