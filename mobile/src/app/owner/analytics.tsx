import { useState } from 'react';
import { Text, View } from 'react-native';
import { analytics } from '@/api/services';
import { Select } from '@/components/Select';
import { Bar, Body, Card, Chips, ErrorState, Loading, Screen, Section, Stat, StatGrid, Strong } from '@/components/ui';
import { color, radius, space } from '@/components/theme';
import { ExportButton } from '@/features/ExportButton';
import { useApi } from '@/hooks/api';
import { inr, period } from '@/lib/format';
import { DEFAULT_TREND_MONTHS, TREND_MONTHS, trendFilters, trendQueryKey, trendTotals } from '@/lib/trends';

/** Occupancy, collection and arrears over time, and the hostels side by side. */
export default function OwnerAnalytics() {
  const [months, setMonths] = useState<number>(DEFAULT_TREND_MONTHS);
  const [propertyId, setPropertyId] = useState('');
  const props = useApi(['analytics', 'comparison'], analytics.propertyComparison);
  const trends = useApi(trendQueryKey(months, propertyId), () => analytics.trends(trendFilters(months, propertyId)));
  const points = trends.data ?? [];
  const t = trendTotals(points);
  const top = Math.max(1, ...points.map((p) => Math.max(p.expected, p.arrears)));

  return (
    <Screen onRefresh={() => { trends.refetch(); props.refetch(); }} refreshing={trends.refreshing}>
      <Chips<string> value={String(months)} onChange={(v) => setMonths(Number(v))} options={TREND_MONTHS.map((m) => ({ value: String(m), label: `${m} months` }))} />
      {(props.data ?? []).length > 1 && (
        <Select<string> label="Property" value={propertyId} onChange={setPropertyId}
          options={[{ value: '', label: 'All properties' }, ...(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))]} />
      )}
      {trends.loading ? <Loading /> : trends.error ? <ErrorState error={trends.error} onRetry={trends.refetch} /> : (
        <>
          <StatGrid>
            <Stat label="Average occupancy" value={`${t.occupancyPct}%`} />
            <Stat label="Rent collected" value={inr(t.collected)} tone="good" />
            <Stat label="Collection rate" value={t.expected ? `${Math.round((t.collected / t.expected) * 100)}%` : '—'} />
            <Stat label="Arrears" value={inr(t.arrears)} tone={t.arrears ? 'bad' : undefined} />
          </StatGrid>

          <Section title="Occupancy by month">
            <Card>
              {points.map((p) => (
                <View key={p.period} style={{ marginBottom: space.md }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.xs }}><Body>{period(p.period)}</Body><Body muted>{p.occupancyPct}%</Body></View>
                  <Bar pct={p.occupancyPct} label={`${period(p.period)}: ${p.occupancyPct}% occupied`} />
                </View>
              ))}
            </Card>
          </Section>

          <Section title="Rent by month">
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: space.sm }}
                accessibilityLabel={points.map((p) => `${p.label}: ${inr(p.collected)} of ${inr(p.expected)}, ${inr(p.arrears)} in arrears`).join('; ')}>
                {points.map((p) => (
                  <View key={p.period} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
                      {([[p.expected, color.lineStrong], [p.collected, color.primary], [p.arrears, color.brick]] as const).map(([v, c]) => (
                        <View key={c} style={{ flex: 1, height: `${(v / top) * 100}%`, backgroundColor: c, borderTopLeftRadius: radius.sm / 4, borderTopRightRadius: radius.sm / 4 }} />
                      ))}
                    </View>
                    <Text style={{ fontSize: 11, color: color.dust, marginTop: 4, textAlign: 'center' }}>{p.label}</Text>
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.md }}>
                {([['Expected', color.lineStrong], ['Collected', color.primary], ['Arrears', color.brick]] as const).map(([l, c]) => (
                  <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                    <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c }} /><Body muted>{l}</Body>
                  </View>
                ))}
              </View>
              {points.map((p) => <Body key={p.period} muted>{period(p.period)}: {inr(p.collected)} of {inr(p.expected)}{p.complaints ? ` · ${p.complaints} complaints` : ''}</Body>)}
            </Card>
          </Section>
          <ExportButton name={`analytics-${months}-months`} rows={points} columns={[
            { header: 'Month', value: (p) => p.period }, { header: 'Occupancy %', value: (p) => p.occupancyPct }, { header: 'Expected', value: (p) => p.expected },
            { header: 'Collected', value: (p) => p.collected }, { header: 'Arrears', value: (p) => p.arrears }, { header: 'Complaints', value: (p) => p.complaints },
          ]} />
        </>
      )}

      <Section title="Hostels this month">
        {props.loading ? <Loading /> : props.error ? <ErrorState error={props.error} onRetry={props.refetch} /> : [...(props.data ?? [])].sort((a, b) => b.stats.occupancyPct - a.stats.occupancyPct).map((p) => {
          const owed = Math.max(0, p.stats.expectedRent - p.stats.collectedRent);
          return (
            <Card key={p.id}>
              <Strong>{p.name}</Strong>
              <Body muted>{p.stats.occupancyPct}% occupied · {p.stats.openComplaints ?? 0} open complaints</Body>
              <View style={{ marginVertical: space.sm }}><Bar pct={p.stats.occupancyPct} label={`${p.stats.occupancyPct}% occupied`} /></View>
              <Body>{inr(p.stats.collectedRent)} of {inr(p.stats.expectedRent)}{p.stats.expectedRent ? ` (${Math.round((p.stats.collectedRent / p.stats.expectedRent) * 100)}%)` : ''}{owed ? ` · ${inr(owed)} to collect` : ''}</Body>
            </Card>
          );
        })}
      </Section>
    </Screen>
  );
}
