import { useRouter } from 'expo-router';
import { useState } from 'react';
import { auth } from '@/api/services';
import { useSession, useUser } from '@/auth/session';
import { Body, Button, Card, Field, Notice, Row, Screen, Section, Toggle } from '@/components/ui';
import { useAction } from '@/hooks/api';
import { isIndianPhone } from '@/lib/format';

/** Your own name, mobile number and email preference. */
export default function AccountProfile() {
  const router = useRouter();
  const user = useUser();
  const { setUser } = useSession();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const save = useAction(auth.updateProfile);
  const digest = useAction(auth.updateProfile);

  async function submit() {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Enter your name';
    if (!isIndianPhone(phone)) e.phone = 'Enter a 10-digit Indian mobile number';
    save.setFieldErrors(e);
    if (Object.keys(e).length) return;
    const out = await save.runFor({ name: name.trim(), phone: phone.trim() });
    if (out.ok) setUser(out.value);
  }
  async function setDigest(emailDigest: boolean) {
    const out = await digest.runFor({ preferences: { emailDigest } });
    if (out.ok) setUser(out.value);
  }

  return (
    <Screen>
      <Field label="Name" value={name} onChangeText={setName} error={save.fieldErrors.name} hint="Shown to staff and on receipts" />
      <Field label="Mobile number" value={phone} onChangeText={setPhone} error={save.fieldErrors.phone} keyboardType="phone-pad" />
      <Body muted style={{ marginBottom: 12 }}>
        {user.role === 'student' ? `Your email is ${user.email}. Change it under My profile.` : `Your email is ${user.email}. Ask ${user.role === 'owner' ? '' : "your hostel's owner or "}StayPookie support to change it.`}
      </Body>
      <Notice error={save.error} />
      {save.done && <Notice message="Saved." tone="good" />}
      <Button title="Save" onPress={() => { void submit(); }} loading={save.busy} />
      {user.role === 'student' && <Card style={{ marginTop: 16 }}><Row title="My profile" subtitle="Email, address and emergency contacts" icon="person-outline" onPress={() => router.push('/student/profile')} /></Card>}
      <Section title="Email">
        <Notice error={digest.error} />
        <Toggle label="Weekly email digest" hint="An email of anything you haven't read" value={user.preferences.emailDigest} onChange={(v) => { if (!digest.busy) void setDigest(v); }} />
      </Section>
    </Screen>
  );
}
