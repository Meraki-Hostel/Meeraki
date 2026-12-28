import { FlatList, RefreshControl, Text, View } from 'react-native';
import { useState } from 'react';
import { feedback } from '@/api/services';
import { Body, Card, Chips, Empty, ErrorState, Loading, Row, Section, Strong } from '@/components/ui';
import { color, radius, space } from '@/components/theme';
import type { FeedbackCategory } from '@/contract/domain';
import type { FeedbackSummary, FeedbackView } from '@/contract/interfaces';
import { ExportButton } from '@/features/ExportButton';
import { useApi } from '@/hooks/api';
import { sharePct, stars } from '@/lib/feedback';
import { ago, humanize } from '@/lib/format';
import { FEEDBACK_CATEGORIES } from '@/lib/labels';

type Filter = FeedbackCategory | '';

const FILTERS: { value: Filter; label: string }[] = [{ value: '', label: 'All' }, ...FEEDBACK_CATEGORIES];

/** Residents' ratings, read-only: an overall summary (always all feedback), then the list, filterable by category. */
export default function ManagerFeedback() {
  const [category, setCategory] = useState<Filter>('');
  const summary = useApi(['feedback', 'summary'], feedback.summary);
  const list = useApi(['feedback', 'list', category || 'all'], () => feedback.list(category ? { category } : {}));

  const header = (
    <View>
      <SummarySection data={summary.data} error={summary.error} loading={summary.loading} refetch={summary.refetch} />
      <Section title="Responses">
        <Chips<Filter> value={category} onChange={setCategory} options={FILTERS} />
        <ExportButton name="feedback" rows={list.data ?? []} columns={[
          { header: 'Date', value: (f) => f.createdAt.slice(0, 10) }, { header: 'Resident', value: (f) => f.studentName }, { header: 'Category', value: (f) => f.category },
          { header: 'Rating', value: (f) => f.rating }, { header: 'Comment', value: (f) => f.comment },
        ]} />
      </Section>
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl * 2 }}
      data={list.error ? [] : list.data ?? []}
      keyExtractor={(f) => f.id}
      renderItem={({ item }) => <FeedbackCard f={item} />}
      ListHeaderComponent={header}
      ListEmptyComponent={
        list.loading ? <Loading />
          : list.error ? <ErrorState error={list.error} onRetry={list.refetch} />
          : <Empty title="No feedback yet" body={category ? 'Nothing in this category.' : undefined} icon="star-outline" />
      }
      refreshControl={
        <RefreshControl
          refreshing={summary.refreshing || list.refreshing}
          onRefresh={() => { summary.refetch(); list.refetch(); }}
          tintColor={color.primary}
        />
      }
      keyboardShouldPersistTaps="handled"
    />
  );
}

function SummarySection({ data, error, loading, refetch }: { data?: FeedbackSummary; error: unknown; loading: boolean; refetch: () => void }) {
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const s = data;
  if (s.total === 0) return <Card><Body muted>No responses yet.</Body></Card>;
  return (
    <>
      <Card>
        <Text style={{ fontSize: 40, fontWeight: '600', color: color.ink }} accessibilityLabel={`Average rating ${s.average.toFixed(1)} out of 5`}>
          {s.average.toFixed(1)}<Text style={{ fontSize: 18, color: color.dust }}> / 5</Text>
        </Text>
        <Text style={{ fontSize: 20, color: color.amber }}>{stars(s.average)}</Text>
        <Body muted>{s.total} {s.total === 1 ? 'response' : 'responses'}</Body>
        <View style={{ marginTop: space.md, gap: space.sm }}>
          {s.distribution.map((d) => (
            <View key={d.rating} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
              accessibilityLabel={`${d.rating} star: ${d.count} of ${s.total}`}>
              <Text style={{ width: 28, fontSize: 12, color: color.dust }}>{d.rating}★</Text>
              <View style={{ flex: 1, height: 8, borderRadius: radius.sm, backgroundColor: color.sand, overflow: 'hidden' }}>
                <View style={{ width: `${sharePct(d.count, s.total)}%`, height: '100%', backgroundColor: color.amber }} />
              </View>
              <Text style={{ width: 28, textAlign: 'right', fontSize: 12, color: color.dust }}>{d.count}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Section title="Average by category">
        <Card>
          {s.byCategory.map((c) => (
            <Row key={c.category} title={humanize(c.category)} subtitle={`${c.count} ${c.count === 1 ? 'response' : 'responses'}`}
              right={<Strong>{c.average.toFixed(1)} / 5</Strong>} />
          ))}
        </Card>
      </Section>
    </>
  );
}

function FeedbackCard({ f }: { f: FeedbackView }) {
  return (
    <Card>
      <Strong>{humanize(f.category)} · {stars(f.rating)}</Strong>
      {!!f.comment && <Body>{f.comment}</Body>}
      <Body muted>{f.studentName} · {ago(f.createdAt)}</Body>
    </Card>
  );
}
