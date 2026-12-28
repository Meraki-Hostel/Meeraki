import { View } from 'react-native';
import { Bar, Body, Field } from '@/components/ui';
import { space } from '@/components/theme';
import { passwordScore } from '@/lib/authLinks';

const LABELS = ['Weak', 'Weak', 'Fair', 'Good', 'Strong'];

/** A new password typed twice, with how strong it is. */
export function NewPassword({ password, confirm, onPassword, onConfirm, errors }: {
  password: string; confirm: string; onPassword: (v: string) => void; onConfirm: (v: string) => void; errors: { password?: string; confirm?: string };
}) {
  const score = passwordScore(password);
  return (
    <>
      <Field label="New password" secureTextEntry value={password} onChangeText={onPassword} error={errors.password} autoComplete="new-password" textContentType="newPassword"
        hint="At least 8 characters, with a number or symbol" />
      {!!password && (
        <View style={{ marginTop: -space.sm, marginBottom: space.md }}>
          <Bar pct={score * 25} tone={score < 2 ? 'bad' : score === 2 ? 'warn' : 'good'} label={`Password strength: ${LABELS[score]}`} />
          <Body muted>{LABELS[score]}</Body>
        </View>
      )}
      <Field label="Type it again" secureTextEntry value={confirm} onChangeText={onConfirm} error={errors.confirm} autoComplete="new-password" textContentType="newPassword" />
    </>
  );
}
