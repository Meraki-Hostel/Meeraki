import { Alert, View } from 'react-native';
import { settings } from '@/api/services';
import { Badge, Bar, Body, Button, Card, Empty, ErrorState, Loading, Notice, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import type { SubscriptionPlan } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';
import { inr } from '@/lib/format';

/** The organization's plan, how much of it is used, and switching to another. */
export default function Plans() {
  const u = useApi(['settings', 'plan'], settings.planUsage);
  const change = useAction(settings.changePlan);
  if (u.loading) return <Loading />;
  if (u.error || !u.data) return <Screen><ErrorState error={u.error} onRetry={u.refetch} /></Screen>;
  // An app older than the server can meet a pricing model it doesn't know. Say so instead of crashing.
  if (!u.data.plan || !u.data.plans) return <Screen><Empty title="Update the app" body="Install the latest version to see your plan." icon="download-outline" /></Screen>;
  const { plan, plans, properties, beds, staff } = u.data;
  const usage: [string, number, number][] = [['Properties', properties, plan.propertyLimit], ['Beds', beds, plan.bedLimit], ['Active staff', staff, plan.staffLimit]];

  function choose(p: SubscriptionPlan) {
    Alert.alert(`Switch to ${p.name}?`, `${inr(p.pricePerMonth)} a month. Your limits change straight away. Nothing is charged in the app.`, [
      { text: 'Cancel', style: 'cancel' }, { text: 'Switch', onPress: () => { void change.run(p.id); } },
    ]);
  }

  return (
    <Screen onRefresh={u.refetch} refreshing={u.refreshing}>
      <Card>
        <Body muted>Current plan</Body>
        <Strong>{plan.name} · {inr(plan.pricePerMonth)} a month</Strong>
        {usage.map(([label, used, limit]) => {
          const pct = limit ? Math.round((used / limit) * 100) : 0;
          return (
            <View key={label} style={{ marginTop: space.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.xs }}>
                <Body>{label}</Body>
                <Body muted>{used} of {limit}{pct >= 100 ? ' · limit reached' : pct >= 80 ? ' · nearly full' : ''}</Body>
              </View>
              <Bar pct={pct} tone={pct >= 100 ? 'bad' : pct >= 80 ? 'warn' : 'info'} label={`${label}: ${used} of ${limit}`} />
            </View>
          );
        })}
      </Card>
      <Notice error={change.error} />
      <Section title="Plans">
        {plans.map((p) => {
          const current = p.id === plan.id;
          const tooSmall = properties > p.propertyLimit || beds > p.bedLimit;
          return (
            <Card key={p.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Strong>{p.name}</Strong>
                {current && <Badge label="Current" tone="good" />}
              </View>
              <Body>{inr(p.pricePerMonth)} a month</Body>
              <Body muted>Up to {p.propertyLimit} properties, {p.bedLimit} beds and {p.staffLimit} staff</Body>
              {p.features.map((x) => <Body key={x} muted>• {x}</Body>)}
              {!current && <Button title={tooSmall ? 'Too small for your hostels' : `Switch to ${p.name}`} variant="secondary" disabled={tooSmall} loading={change.busy} onPress={() => choose(p)} style={{ marginTop: space.sm }} />}
            </Card>
          );
        })}
      </Section>
    </Screen>
  );
}
