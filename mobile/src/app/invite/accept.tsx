import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';
import { auth } from '@/api/services';
import { Body, Button, Card, ErrorState, Field, Loading, Notice, Screen, Strong, Toggle } from '@/components/ui';
import type { Invitation } from '@/contract/domain';
import { NewPassword } from '@/features/NewPassword';
import { useAction, useApi } from '@/hooks/api';
import { tokenFrom, validateNewPassword } from '@/lib/authLinks';
import { date } from '@/lib/format';

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

/** A new resident, manager or staff member opens their invitation and chooses a password. */
export default function AcceptInvitation() {
  const { token: given } = useLocalSearchParams<{ token?: string }>();
  const [token, setToken] = useState(given ?? '');
  const [text, setText] = useState('');
  const [missing, setMissing] = useState(false);
  // Kept here because a successful accept reloads the invitation, which then reads "already used".
  const [readyEmail, setReadyEmail] = useState('');
  const router = useRouter();
  const invite = useApi(['invitation', token], () => auth.getInvitation(token), { enabled: !!token });

  if (readyEmail) {
    return (
      <Screen>
        <Card><Strong>Your account is ready</Strong><Body>Sign in with {readyEmail} and the password you just chose.</Body></Card>
        <Button title="Go to sign in" onPress={() => router.dismissTo('/login')} />
      </Screen>
    );
  }
  if (!token) {
    const next = () => { const t = tokenFrom(text); if (t) setToken(t); else setMissing(true); };
    return (
      <Screen>
        <Body muted style={{ marginBottom: 12 }}>Your hostel sent you a link by email or message. Copy it and paste it here.</Body>
        <Field label="Invitation link" value={text} onChangeText={(v) => { setText(v); setMissing(false); }} error={missing ? 'Paste the link from your invitation' : undefined} autoCapitalize="none" autoCorrect={false} />
        <Button title="Continue" onPress={next} />
      </Screen>
    );
  }
  if (invite.loading) return <Loading />;
  if (invite.error || !invite.data) {
    const code = invite.error?.code;
    const again = <Button title="Use a different link" variant="secondary" onPress={() => { setToken(''); setText(''); }} style={{ marginTop: 12 }} />;
    if (code === 'EXPIRED') return <Screen><Card><Strong>This invitation has expired</Strong><Body>Ask your hostel office for a new one.</Body></Card>{again}</Screen>;
    if (code === 'CONFLICT') return <Screen><Card><Strong>This invitation was already used</Strong><Body>Sign in with your email and the password you chose.</Body></Card>{again}</Screen>;
    if (code === 'NOT_FOUND' || code === 'VALIDATION') return <Screen><Card><Strong>Invitation not found</Strong><Body>Check that you copied the whole link, or ask your hostel office for a new one.</Body></Card>{again}</Screen>;
    return <Screen><ErrorState error={invite.error} onRetry={invite.refetch} />{again}</Screen>;
  }
  return <Accept token={token} invite={invite.data} onReady={setReadyEmail} />;
}

function Accept({ token, invite, onReady }: { token: string; invite: Invitation; onReady: (email: string) => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agree, setAgree] = useState(false);
  const accept = useAction(auth.acceptInvitation);

  async function submit() {
    const e = validateNewPassword(password, confirm);
    if (!agree) e.agree = 'Accept these to continue';
    accept.setFieldErrors(e);
    if (Object.keys(e).length) return;
    if (await accept.run(token, password)) onReady(invite.email);
  }

  return (
    <Screen>
      <Card>
        <Strong>Welcome, {invite.name}</Strong>
        <Body>{invite.invitedBy} invited you as {invite.role === 'student' ? 'a resident' : invite.role === 'owner' ? 'an owner' : `a ${invite.role === 'staff' ? 'member of staff' : invite.role}`}.</Body>
        <Body muted>{invite.email} · valid until {date(invite.expiresAt)}</Body>
      </Card>
      <NewPassword password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} errors={accept.fieldErrors} />
      <Toggle label="I accept the house rules, terms of use and privacy policy" value={agree} onChange={setAgree} error={accept.fieldErrors.agree} />
      {!!WEB_URL && (
        <View style={{ flexDirection: 'row' }}>
          <Button title="Read the terms" variant="ghost" onPress={() => { void WebBrowser.openBrowserAsync(`${WEB_URL}/terms`); }} style={{ flex: 1 }} />
          <Button title="Privacy policy" variant="ghost" onPress={() => { void WebBrowser.openBrowserAsync(`${WEB_URL}/privacy`); }} style={{ flex: 1 }} />
        </View>
      )}
      <Notice error={accept.error} />
      <Button title="Create my account" onPress={submit} loading={accept.busy} />
    </Screen>
  );
}
