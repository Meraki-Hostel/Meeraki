import { View } from 'react-native';
import { settings } from '@/api/services';
import { Body, Card, Empty, ErrorState, Loading, Screen, Section, Strong } from '@/components/ui';
import { space } from '@/components/theme';
import { useApi } from '@/hooks/api';
import { inr } from '@/lib/format';
import { amountSteps, bedCount } from '@/lib/plan';

/** One price per occupied bed, with today's estimate. Nothing is charged in the app. */
export default function Plan() {
  const u = useApi(['settings', 'plan'], settings.planUsage);
  if (u.loading) return <Loading />;
  if (u.error || !u.data) return <Screen><ErrorState error={u.error} onRetry={u.refetch} /></Screen>;
  // An app older than the server can meet a pricing model it doesn't know. Say so instead of crashing.
  if (!u.data.pricing) return <Screen><Empty title="Update the app" body="Install the latest version to see your plan." icon="download-outline" /></Screen>;
  const { pricing: p, properties, occupiedBeds, monthlyAmount } = u.data;
  const steps = amountSteps(occupiedBeds, p);
  const minimumApplies = steps.reduce((sum, [, amount]) => sum + amount, 0) < p.minimum;

  return (
    <Screen onRefresh={u.refetch} refreshing={u.refreshing}>
      <Card>
        <Body muted>Estimate for today’s occupied beds</Body>
        {monthlyAmount === null ? (
          <>
            <Strong>Price agreed with you</Strong>
            <Body>You have {bedCount(occupiedBeds)} occupied. Above {bedCount(p.customAbove)} we agree the price with you directly.</Body>
          </>
        ) : (
          <>
            <Strong>{inr(monthlyAmount)} a month</Strong>
            {steps.map(([label, amount]) => <Line key={label} label={label} value={inr(amount)} />)}
            {minimumApplies && <Line label="Monthly minimum applies" value={inr(p.minimum)} />}
          </>
        )}
        <Body muted style={{ marginTop: space.sm }}>Nothing is charged through the app.</Body>
      </Card>
      <Section title="Occupied beds">
        <Card>
          {properties.length === 0 ? <Body>You have no properties yet.</Body>
            : properties.map((r) => <Line key={r.id} label={r.name} value={`${r.occupiedBeds} of ${r.totalBeds}`} />)}
          <Body muted style={{ marginTop: space.sm }}>Added together across your properties. Empty beds are free.</Body>
        </Card>
      </Section>
      <Section title="How the price works">
        <Card>
          <Line label={`Beds 1 to ${p.firstBeds}`} value={`${inr(p.firstRate)} each`} />
          <Line label={`Every bed after ${p.firstBeds}`} value={`${inr(p.nextRate)} each`} />
          <Line label="Monthly minimum" value={inr(p.minimum)} />
          <Line label={`Over ${bedCount(p.customAbove)}`} value="Agreed with you" />
          <Body muted style={{ marginTop: space.sm }}>Per occupied bed, per month. Every feature is included, with no limit on properties, rooms or staff.</Body>
        </Card>
      </Section>
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md, marginTop: space.xs }}>
      <Body style={{ flexShrink: 1 }}>{label}</Body>
      <Body>{value}</Body>
    </View>
  );
}
