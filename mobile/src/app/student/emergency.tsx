import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { emergency, properties, students } from '@/api/services';
import { Badge, Body, Button, Card, Chips, Field, Notice, Row, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { EmergencyType } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { ago } from '@/lib/format';
import { EMERGENCY_TYPES } from '@/lib/labels';

const HELPLINES = [
  { name: 'Police and all emergencies', number: '112' }, { name: 'Ambulance', number: '108' }, { name: 'Fire', number: '101' }, { name: 'Women’s helpline', number: '1091' },
];
const call = (number: string) => { void Linking.openURL(`tel:${number}`); };

export default function StudentEmergency() {
  const me = useApi(['students', 'me'], students.me);
  const s = me.data?.student;
  const hostel = useApi(['properties', s?.propertyId], () => properties.get(s!.propertyId), { enabled: !!s });
  const alerts = useApi(['emergency'], () => emergency.list());
  const raise = useAction(emergency.raise);
  const [type, setType] = useState<EmergencyType>('medical');
  const [message, setMessage] = useState('');
  const [location, setLocation] = useState('');

  const room = s?.roomNumber ? `Room ${s.roomNumber}` : '';

  function confirm() {
    if (!message.trim()) { raise.setFieldErrors({ message: 'Say what is happening' }); return; }
    Alert.alert('Send emergency alert?', 'The warden and hostel staff are alerted right away.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send alert', style: 'destructive', onPress: () => { void raise.run({ type, message: message.trim(), location: location.trim() || room || undefined }); } },
    ]);
  }

  const open = (alerts.data ?? []).filter((a) => a.status !== 'resolved');

  return (
    <Screen onRefresh={alerts.refetch} refreshing={alerts.refreshing}>
      <Card>
        <Strong>In danger right now?</Strong>
        <Body>Call the national emergency number first. Then alert your hostel.</Body>
        <Button title="Call 112" icon="call" variant="danger" onPress={() => call('112')} style={{ marginTop: space.sm }} />
      </Card>

      {raise.done && <Notice message="Alert sent. Staff have been notified." tone="good" />}
      <Notice error={raise.error} />
      <Chips<EmergencyType> label="What kind?" value={type} onChange={setType} options={EMERGENCY_TYPES} />
      <Field label="What is happening?" value={message} onChangeText={setMessage} error={raise.fieldErrors.message} multiline maxLength={500} />
      <Field label="Where?" value={location} onChangeText={setLocation} error={raise.fieldErrors.location} placeholder={room || 'e.g. 2nd floor corridor'} maxLength={120} />
      <Button title="Alert hostel staff" icon="warning" variant="danger" onPress={confirm} loading={raise.busy} />

      {open.length > 0 && (
        <Section title="Your open alerts">
          {open.map((a) => (
            <Card key={a.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Strong>{a.type}</Strong>
                <Badge label={a.status} />
              </View>
              <Body>{a.message}</Body>
              <Body muted>{ago(a.createdAt)}{a.acknowledgedBy ? ` · seen by ${a.acknowledgedBy}` : ''}</Body>
            </Card>
          ))}
        </Section>
      )}

      <Section title="Who to call">
        <Card>
          {!!hostel.data?.phone && <Row title={`${hostel.data.name} front desk`} subtitle={`${hostel.data.phone}${hostel.data.stats.managerName ? ` · Manager: ${hostel.data.stats.managerName}` : ''}`} icon="call-outline" onPress={() => call(hostel.data!.phone)} />}
          {!!s?.emergencyPhone && <Row title={s.emergencyName || 'Your emergency contact'} subtitle={s.emergencyPhone} icon="call-outline" onPress={() => call(s.emergencyPhone)} />}
          {!!s?.guardianPhone && <Row title={`${s.guardianName} (${s.guardianRelation})`} subtitle={s.guardianPhone} icon="call-outline" onPress={() => call(s.guardianPhone)} />}
          {HELPLINES.map((h) => <Row key={h.number} title={h.name} subtitle={h.number} icon="call-outline" onPress={() => call(h.number)} />)}
        </Card>
      </Section>

      {!!hostel.data && (
        <Section title="Tell them where you are">
          <Card><Body>{hostel.data.name}, {hostel.data.address}, {hostel.data.city} {hostel.data.pincode}{room ? `. ${room}` : ''}{s?.bloodGroup ? `. Blood group ${s.bloodGroup}` : ''}.</Body></Card>
        </Section>
      )}

      <Section title="Safety basics">
        <Card>
          <Body>In a fire, leave by the nearest stairs, never the lift, and warn others on your way out.</Body>
          <Body>If someone is hurt or unwell, tell the warden at once and stay with them.</Body>
          <Body>Do not let in people you do not know. Report a lost key or ID to the front desk.</Body>
        </Card>
      </Section>
    </Screen>
  );
}
