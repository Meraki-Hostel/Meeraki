import { useLocalSearchParams } from 'expo-router';
import { EventForm } from '@/features/EventForm';

export default function OwnerEventForm() {
  const { id, propertyId } = useLocalSearchParams<{ id?: string; propertyId?: string }>();
  return <EventForm id={id} propertyId={propertyId} />;
}
