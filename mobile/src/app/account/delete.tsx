import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';
import { auth } from '@/api/services';
import { useUser } from '@/auth/session';
import { Body, Button, Card, Notice, Screen, Strong } from '@/components/ui';
import { useAction } from '@/hooks/api';
import { DELETION_INFO, deletionView } from '@/lib/deletion';

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

/** Ask the hostel to delete this account and its data. Nothing is deleted straight away. */
export default function DeleteAccount() {
  const user = useUser();
  const send = useAction(auth.requestAccountDeletion);
  const view = deletionView(user.role, send.result);
  const info = user.role === 'owner' ? null : DELETION_INFO[user.role];

  function confirm() {
    if (!info) return;
    Alert.alert('Request deletion?', info.confirm, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send request', style: 'destructive', onPress: () => { void send.run(); } },
    ]);
  }

  return (
    <Screen>
      {info ? <Body>{info.intro}</Body> : null}
      {view.kind === 'owner' ? <Card><Body>{view.message}</Body></Card> : null}
      {info ? (
        <>
          <Card><Strong>What is deleted</Strong><Body>{info.deleted}</Body></Card>
          <Card><Strong>What the hostel may keep</Strong><Body>{info.kept}</Body></Card>
        </>
      ) : null}
      <Notice error={send.error} />
      {view.kind === 'sent' ? <Card><Strong>{view.title}</Strong><Body>{view.message}</Body></Card> : null}
      {view.kind === 'ask' ? <Button title="Request deletion" variant="danger" onPress={confirm} loading={send.busy} /> : null}
      {WEB_URL ? (
        <Button title="Read the privacy policy" variant="ghost" onPress={() => { void WebBrowser.openBrowserAsync(`${WEB_URL}/privacy#deletion`); }} />
      ) : null}
    </Screen>
  );
}
