import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { analytics } from '@/api/services';
import { Select } from '@/components/Select';
import { Body, Card, Chips, ErrorState, Loading, Row, Screen, Section, Stat, StatGrid } from '@/components/ui';
import { color, radius, space } from '@/components/theme';
import { useApi } from '@/hooks/api';
import { inr, period, todayISO } from '@/lib/format';
import { recentPeriods } from '@/lib/list';
import { DEFAULT_TREND_MONTHS, TREND_MONTHS, trendFilters, trendQueryKey, trendTitle } from '@/lib/trends';

export default function OwnerDashboard() {
  const router = useRouter();
  // The chart's range and property live in screen state only; the figures above and the property list stay portfolio-wide.
  const [months, setMonths] = useState<number>(DEFAULT_TREND_MONTHS);
  const [propertyId, setPropertyId] = useState('');
  const recent = recentPeriods(12, todayISO());
  const [month, setMonth] = useState(recent[0]);
  const o = useApi(['analytics', 'owner', month], () => analytics.ownerOverview(month));
  const props = useApi(['analytics', 'comparison'], analytics.propertyComparison);
  const hostels = props.data ?? [];

  // Tabs stay mounted when you switch away, so reset the selection when this screen loses focus.
  useFocusEffect(useCallback(() => () => {
    setMonths(DEFAULT_TREND_MONTHS);
    setPropertyId('');
  }, []));

  // If the chosen property is gone from the latest list, clear it. Only once the list has loaded.
  // Adjusting state during render (guarded, so it settles after one extra pass) is React's
  // recommended way to reset state that depends on fetched data; no effect is needed.
  const propertyGone = !!propertyId && !!props.data && !props.data.some((p) => p.id === propertyId);
  if (propertyGone) setPropertyId('');
  // Within this pass, never query or highlight a property that no longer exists.
  const selected = propertyGone ? '' : propertyId;
  const trends = useApi(trendQueryKey(months, selected), () => analytics.trends(trendFilters(months, selected)));

  if (o.loading) return <Loading />;
  if (o.error || !o.data) return <Screen><ErrorState error={o.error} onRetry={o.refetch} /></Screen>;
  const d = o.data;
  const points = trends.data ?? [];
  const max = Math.max(1, ...points.map((p) => p.expected));
  const delta = d.collection.collectionPct - d.lastMonthCollectionPct;

  return (
    <Screen onRefresh={() => { o.refetch(); trends.refetch(); props.refetch(); }} refreshing={o.refreshing}>
      <Select<string> label="Month" value={month} onChange={setMonth} options={recent.map((m) => ({ value: m, label: period(m) }))} />
      <StatGrid>
        <Stat label="Occupancy" value={`${d.occupancyPct}%`} />
        <Stat label="Residents" value={String(d.students)} />
        <Stat label={`Collected, ${period(month)}`} value={inr(d.collection.collected)} tone="good" />
        <Stat label="Overdue" value={inr(d.collection.overdue)} tone={d.collection.overdue ? 'bad' : undefined} />
      </StatGrid>
      <Body muted style={{ marginTop: space.sm } as object}>
        {d.collection.collectionPct}% of {inr(d.collection.expected)} collected ({delta >= 0 ? '+' : ''}{delta} pts vs the month before) · {d.occupiedBeds}/{d.beds} beds · {d.activeProperties} active properties
      </Body>

      <Section title={trendTitle(months)}>
        <Chips<string> label="Period" value={String(months)} onChange={(v) => setMonths(Number(v))}
          options={TREND_MONTHS.map((m) => ({ value: String(m), label: `${m} months` }))} />
        {hostels.length > 1 && (
          <Chips<string> label="Property" value={selected} onChange={setPropertyId}
            options={[{ value: '', label: 'All properties' }, ...hostels.map((p) => ({ value: p.id, label: p.name }))]} />
        )}
        {trends.loading ? <Loading /> : trends.error ? <ErrorState error={trends.error} onRetry={trends.refetch} /> : points.length === 0 ? (
          <Body muted>No data for this selection.</Body>
        ) : (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: space.sm }}
              accessibilityLabel={points.map((p) => `${p.label}: ${inr(p.collected)} of ${inr(p.expected)}`).join('; ')}>
              {points.map((p) => (
                <View key={p.period} style={{ flex: 1, alignItems: 'center', height: '100%' }}>
                  <View style={{ flex: 1, width: '70%', justifyContent: 'flex-end' }}>
                    <View style={{ height: `${(p.expected / max) * 100}%`, backgroundColor: color.sand, borderRadius: radius.sm, justifyContent: 'flex-end', overflow: 'hidden' }}>
                      <View style={{ height: `${p.expected ? (p.collected / p.expected) * 100 : 0}%`, backgroundColor: color.primary }} />
                    </View>
                  </View>
                  <Text style={{ fontSize: 11, color: color.dust, marginTop: 4 }}>{p.label}</Text>
                </View>
              ))}
            </View>
            <Body muted style={{ marginTop: space.sm } as object}>
              Dark: collected · light: expected{selected ? ` · ${hostels.find((p) => p.id === selected)?.name ?? ''}` : ''}
            </Body>
          </Card>
        )}
      </Section>

      <Section title="Look closer">
        <Card>
          <Row title="Analytics" subtitle="Occupancy, collection and arrears over time" icon="stats-chart-outline" onPress={() => router.push('/owner/analytics')} />
          <Row title="Activity" subtitle="Who did what, in every hostel" icon="time-outline" onPress={() => router.push('/owner/activity')} />
        </Card>
      </Section>

      <Section title="Properties">
        {props.error ? <ErrorState error={props.error} onRetry={props.refetch} /> : (
          <Card>
            {(props.data ?? []).map((p) => (
              <Row key={p.id} title={p.name} icon="business-outline"
                subtitle={`${p.stats.occupancyPct}% occupied · ${inr(p.stats.collectedRent)} / ${inr(p.stats.expectedRent)}${p.stats.openComplaints ? ` · ${p.stats.openComplaints} open complaints` : ''}`}
                onPress={() => router.push(`/owner/properties/${p.id}`)} />
            ))}
          </Card>
        )}
      </Section>
    </Screen>
  );
}
