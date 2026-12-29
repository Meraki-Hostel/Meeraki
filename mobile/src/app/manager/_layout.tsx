import { Stack } from 'expo-router';
import { color } from '@/components/theme';

export default function ManagerLayout() {
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: color.bg }, headerTintColor: color.ink, headerShadowVisible: false,
      contentStyle: { backgroundColor: color.bg }, headerBackButtonDisplayMode: 'minimal',
    }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="complaints/[id]" options={{ title: 'Complaint' }} />
      <Stack.Screen name="record-payment" options={{ title: 'Record payment', presentation: 'modal' }} />
      <Stack.Screen name="visitors/walk-in" options={{ title: 'Walk-in visitor', presentation: 'modal' }} />
      <Stack.Screen name="students/index" options={{ title: 'Residents' }} />
      <Stack.Screen name="students/[id]" options={{ title: 'Resident' }} />
      <Stack.Screen name="students/form" options={{ title: 'Resident details', presentation: 'modal' }} />
      <Stack.Screen name="students/bed" options={{ title: 'Choose a bed', presentation: 'modal' }} />
      <Stack.Screen name="rooms/index" options={{ title: 'Rooms & beds' }} />
      <Stack.Screen name="rooms/new" options={{ title: 'Add rooms', presentation: 'modal' }} />
      <Stack.Screen name="rooms/edit" options={{ title: 'Edit room', presentation: 'modal' }} />
      <Stack.Screen name="rooms/bed" options={{ title: 'Bed' }} />
      <Stack.Screen name="staff/index" options={{ title: 'Staff' }} />
      <Stack.Screen name="staff/form" options={{ title: 'Staff member', presentation: 'modal' }} />
      <Stack.Screen name="activity" options={{ title: 'Activity' }} />
      <Stack.Screen name="maintenance/index" options={{ title: 'Maintenance' }} />
      <Stack.Screen name="maintenance/[id]" options={{ title: 'Ticket' }} />
      <Stack.Screen name="maintenance/new" options={{ title: 'New ticket', presentation: 'modal' }} />
      <Stack.Screen name="inventory/index" options={{ title: 'Inventory' }} />
      <Stack.Screen name="inventory/new" options={{ title: 'Add item', presentation: 'modal' }} />
      <Stack.Screen name="inventory/[id]" options={{ title: 'Stock history' }} />
      <Stack.Screen name="announcements/index" options={{ title: 'Announcements' }} />
      <Stack.Screen name="announcements/new" options={{ title: 'Announcement', presentation: 'modal' }} />
      <Stack.Screen name="events/index" options={{ title: 'Events' }} />
      <Stack.Screen name="events/form" options={{ title: 'Event', presentation: 'modal' }} />
      <Stack.Screen name="emergency" options={{ title: 'Emergency alerts' }} />
      <Stack.Screen name="feedback" options={{ title: 'Feedback' }} />
    </Stack>
  );
}
