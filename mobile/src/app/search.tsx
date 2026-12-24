import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { search } from '@/api/services';
import { useUser } from '@/auth/session';
import { Body, Card, Empty, ErrorState, Field, Loading, Row, Screen, Section, type IconName } from '@/components/ui';
import type { SearchResult } from '@/contract/interfaces';
import { useApi } from '@/hooks/api';
import { searchRouteFor } from '@/lib/links';

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');
const MIN_CHARS = 2;

const KINDS: { kind: SearchResult['kind']; title: string; icon: IconName }[] = [
  { kind: 'student', title: 'Students', icon: 'person-outline' },
  { kind: 'room', title: 'Rooms', icon: 'bed-outline' },
  { kind: 'property', title: 'Properties', icon: 'business-outline' },
  { kind: 'complaint', title: 'Complaints', icon: 'chatbubble-ellipses-outline' },
  { kind: 'payment', title: 'Payments', icon: 'receipt-outline' },
  { kind: 'notice', title: 'Notices', icon: 'megaphone-outline' },
  { kind: 'staff', title: 'Staff', icon: 'people-outline' },
  { kind: 'page', title: 'Pages', icon: 'compass-outline' },
];

/** Global search for every role, over the same API as the web's Ctrl/Cmd + K. */
export default function SearchScreen() {
  const router = useRouter();
  const user = useUser();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');

  // Search once typing pauses, not on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);

  const ready = query.length >= MIN_CHARS;
  const results = useApi(['search', query], () => search.search(query), { enabled: ready });
  const rows = ready ? results.data ?? [] : [];

  function open(r: SearchResult) {
    const to = searchRouteFor(r.link, user.role);
    if (to) router.push(to as never);
    else if (WEB_URL) void WebBrowser.openBrowserAsync(`${WEB_URL}${r.link}`);
  }

  return (
    <Screen>
      <Field label="Search" value={text} onChangeText={setText} placeholder="Name, room, ticket or receipt number"
        autoFocus autoCorrect={false} autoCapitalize="none" returnKeyType="search" clearButtonMode="while-editing" />
      {!ready ? (
        <Body muted>Type at least {MIN_CHARS} characters.</Body>
      ) : results.loading ? (
        <Loading />
      ) : results.error ? (
        <ErrorState error={results.error} onRetry={results.refetch} />
      ) : rows.length === 0 ? (
        <Empty title={`Nothing found for "${query}"`} icon="search-outline" />
      ) : KINDS.map(({ kind, title, icon }) => {
        const group = rows.filter((r) => r.kind === kind);
        if (!group.length) return null;
        return (
          <Section key={kind} title={title}>
            <Card>
              {group.map((r) => {
                const inApp = searchRouteFor(r.link, user.role) !== null;
                return (
                  <Row key={`${r.kind}:${r.id}`} title={r.title} icon={icon}
                    subtitle={inApp || !WEB_URL ? r.subtitle : `${r.subtitle} · opens on the web`}
                    onPress={inApp || WEB_URL ? () => open(r) : undefined} />
                );
              })}
            </Card>
          </Section>
        );
      })}
    </Screen>
  );
}
