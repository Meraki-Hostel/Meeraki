import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { auth } from '@/api/services';
import { Body, Button, Card, Field, Notice, Screen, Strong } from '@/components/ui';
import { NewPassword } from '@/features/NewPassword';
import { useAction } from '@/hooks/api';
import { tokenFrom, validateNewPassword } from '@/lib/authLinks';

/** Choose a new password with the link from the reset email. */
export default function ResetPassword() {
  const router = useRouter();
  const { token: given } = useLocalSearchParams<{ token?: string }>();
  const [link, setLink] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const reset = useAction(auth.resetPassword);

  function submit() {
    const token = given ?? tokenFrom(link);
    const e = validateNewPassword(password, confirm);
    if (!token) e.link = 'Paste the link from the email';
    reset.setFieldErrors(e);
    if (!Object.keys(e).length) void reset.run(token, password);
  }

  if (reset.done) {
    return (
      <Screen>
        <Card><Strong>Password changed</Strong><Body>You can sign in with it now. Every other device was signed out.</Body></Card>
        <Button title="Go to sign in" onPress={() => router.dismissTo('/login')} />
      </Screen>
    );
  }
  return (
    <Screen>
      {!given && <Field label="Link from the email" value={link} onChangeText={setLink} error={reset.fieldErrors.link ?? reset.fieldErrors.token} placeholder="Paste it here" autoCapitalize="none" autoCorrect={false} />}
      <NewPassword password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} errors={reset.fieldErrors} />
      <Notice error={reset.error} />
      <Button title="Change password" onPress={submit} loading={reset.busy} />
      {reset.error?.code === 'EXPIRED' && <Button title="Get a new link" variant="secondary" onPress={() => router.dismissTo('/forgot-password')} style={{ marginTop: 8 }} />}
    </Screen>
  );
}
