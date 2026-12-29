import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from './ui';
import { space } from './theme';

/**
 * Approve or reject, inline in a card (Alert.prompt is iOS-only, so the text field
 * opens in place). A rejection needs a reason; an approval can carry a note.
 */
export function Decision({ onDecide, busy }: {
  onDecide: (decision: 'approved' | 'rejected', reason?: string) => void; busy?: boolean;
}) {
  const [writing, setWriting] = useState<'approved' | 'rejected' | null>(null);
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  if (writing) {
    const rejecting = writing === 'rejected';
    return (
      <View style={{ marginTop: space.sm }}>
        <Field label={rejecting ? 'Reason (shown to the resident)' : 'Note for the resident'} value={reason} onChangeText={(v) => { setReason(v); setMissing(false); }}
          error={missing ? 'Give a reason for rejecting' : undefined} placeholder={rejecting ? undefined : 'e.g. Sign out at the gate register'} maxLength={500} autoFocus />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button title="Back" variant="secondary" onPress={() => { setWriting(null); setReason(''); setMissing(false); }} style={{ flex: 1 }} />
          <Button title={rejecting ? 'Reject' : 'Approve'} variant={rejecting ? 'danger' : 'primary'} loading={busy} style={{ flex: 1 }}
            onPress={() => (rejecting && !reason.trim() ? setMissing(true) : onDecide(writing, reason.trim() || undefined))} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ marginTop: space.sm }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button title="Reject" variant="secondary" icon="close" onPress={() => setWriting('rejected')} disabled={busy} style={{ flex: 1 }} />
        <Button title="Approve" icon="checkmark" loading={busy} onPress={() => onDecide('approved')} style={{ flex: 1 }} />
      </View>
      <Button title="Approve with a note" variant="ghost" disabled={busy} onPress={() => setWriting('approved')} />
    </View>
  );
}
