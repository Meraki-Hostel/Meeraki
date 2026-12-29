import { useLocalSearchParams, useRouter } from 'expo-router';

/**
 * The chosen tab, kept in the route's `?tab=`. A bottom-tab screen stays mounted, so
 * a notification that links to another of its tabs has to win over what was open.
 */
export function useTab<T extends string>(tabs: readonly T[]): [T, (t: T) => void] {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return [tabs.find((t) => t === tab) ?? tabs[0], (t) => router.setParams({ tab: t })];
}
