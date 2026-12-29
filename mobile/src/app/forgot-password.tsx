import { useRouter } from 'expo-router';
import { useState } from 'react';
import { auth } from '@/api/services';
import { Body, Button, Card, Field, Notice, Screen, Strong } from '@/components/ui';
import { useAction } from '@/hooks/api';
import { isEmail } from '@/lib/forms';
import { isIndianPhone } from '@/lib/format';

export default function ForgotPassword() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const send = useAction(auth.requestPasswordReset);

  function submit() {
    if (!isEmail(identifier) && !isIndianPhone(identifier)) { send.setFieldErrors({ identifier: 'Enter your email or 10-digit phone number' }); return; }
    void send.run(identifier.trim());
  }

  if (send.done && send.result) {
    return (
      <Screen>
        <Card>
          <Strong>Check your email</Strong>
          <Body>If there is an account for that address, a reset link is on its way to {send.result.maskedDestination}. It works once, for 30 minutes.</Body>
        </Card>
        <Body muted>Open the link on this phone to choose a new password, or copy it and paste it here.</Body>
        <Button title="Paste the link" variant="secondary" onPress={() => router.push('/reset-password')} style={{ marginTop: 12 }} />
        <Button title="Back to sign in" variant="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Body muted style={{ marginBottom: 12 }}>Enter the email or phone number on your account. We&apos;ll email you a link to choose a new password.</Body>
      <Notice error={send.error} />
      <Field label="Email or phone" value={identifier} onChangeText={setIdentifier} error={send.fieldErrors.identifier} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="username" onSubmitEditing={submit} />
      <Button title="Send reset link" onPress={submit} loading={send.busy} />
      <Button title="I already have a link" variant="ghost" onPress={() => router.push('/reset-password')} />
    </Screen>
  );
}
