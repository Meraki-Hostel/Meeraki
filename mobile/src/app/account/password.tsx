import { useRouter } from 'expo-router';
import { useState } from 'react';
import { auth } from '@/api/services';
import { Body, Button, Field, Notice, Screen } from '@/components/ui';
import { NewPassword } from '@/features/NewPassword';
import { useAction } from '@/hooks/api';
import { validateNewPassword } from '@/lib/authLinks';

export default function ChangePassword() {
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const change = useAction(auth.changePassword);
  const e = change.fieldErrors;

  async function submit() {
    const errors = validateNewPassword(next, confirm);
    if (!current) errors.currentPassword = 'Enter your current password';
    else if (!errors.password && next === current) errors.password = 'Choose a password different from the current one';
    change.setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    if (await change.run(current, next)) router.back();
  }

  return (
    <Screen>
      <Body muted>Changing your password signs you out on every other device. This phone stays signed in.</Body>
      <Notice error={change.error} />
      <Field label="Current password" secureTextEntry value={current} onChangeText={setCurrent} error={e.currentPassword} autoComplete="current-password" />
      <NewPassword password={next} confirm={confirm} onPassword={setNext} onConfirm={setConfirm} errors={{ password: e.password ?? e.newPassword, confirm: e.confirm }} />
      <Button title="Change password" onPress={() => { void submit(); }} loading={change.busy} />
    </Screen>
  );
}
