import { Stack } from 'expo-router';
import { color } from '@/components/theme';

export default function OwnerLayout() {
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: color.bg }, headerTintColor: color.ink, headerShadowVisible: false,
      contentStyle: { backgroundColor: color.bg }, headerBackButtonDisplayMode: 'minimal',
    }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="complaints/[id]" options={{ title: 'Complaint' }} />
      <Stack.Screen name="properties/[id]" options={{ title: 'Property' }} />
      <Stack.Screen name="properties/form" options={{ title: 'Property details', presentation: 'modal' }} />
      <Stack.Screen name="staff/index" options={{ title: 'Staff' }} />
      <Stack.Screen name="staff/form" options={{ title: 'Staff member', presentation: 'modal' }} />
      <Stack.Screen name="events/index" options={{ title: 'Events' }} />
      <Stack.Screen name="events/form" options={{ title: 'Event', presentation: 'modal' }} />
      <Stack.Screen name="inventory/index" options={{ title: 'Inventory' }} />
      <Stack.Screen name="inventory/new" options={{ title: 'Add item', presentation: 'modal' }} />
      <Stack.Screen name="inventory/[id]" options={{ title: 'Stock history' }} />
      <Stack.Screen name="payouts/index" options={{ title: 'Payout accounts' }} />
      <Stack.Screen name="payouts/form" options={{ title: 'Payout account', presentation: 'modal' }} />
      <Stack.Screen name="plans" options={{ title: 'Plan' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="analytics" options={{ title: 'Analytics' }} />
      <Stack.Screen name="activity" options={{ title: 'Activity' }} />
    </Stack>
  );
}
