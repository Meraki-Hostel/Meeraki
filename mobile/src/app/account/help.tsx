import { useState } from 'react';
import { View } from 'react-native';
import { Body, Card, Row, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import { useUser } from '@/auth/session';
import { CONTACT, faqFor } from '@/lib/help';

/** Help & support for every role: common questions, then who to contact. */
export default function Help() {
  const user = useUser();
  const items = faqFor(user.role);
  const [open, setOpen] = useState<number | null>(0);

  return (
    <Screen>
      <Section title="Frequently asked">
        <Card>
          {items.map((f, i) => (
            <View key={f.q}>
              <Row title={f.q} onPress={() => setOpen(open === i ? null : i)} />
              {open === i && <Body muted style={{ paddingBottom: space.md }}>{f.a}</Body>}
            </View>
          ))}
        </Card>
      </Section>

      <Section title="Need help?">
        <Card>
          {CONTACT.map((c) => (
            <View key={c.title} style={{ marginBottom: space.sm }}>
              <Strong>{c.title}</Strong>
              <Body muted>{c.body}</Body>
            </View>
          ))}
        </Card>
      </Section>
    </Screen>
  );
}
