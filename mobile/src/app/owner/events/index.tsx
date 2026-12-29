import { useLocalSearchParams } from 'expo-router';
import { EventsBoard } from '@/features/EventsBoard';

export default function OwnerEvents() {
  const { propertyId } = useLocalSearchParams<{ propertyId?: string }>();
  return <EventsBoard propertyId={propertyId} />;
}
