import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, Body, Card, Strong } from '@/components/ui';
import { radius, space, tone } from '@/components/theme';
import type { BedView, RoomWithBeds } from '@/contract/interfaces';
import { humanize, inr } from '@/lib/format';

const BED_TONE = { available: tone.good, occupied: tone.info, unavailable: tone.neutral } as const;

const bedText = (b: BedView) => (b.status === 'occupied' ? b.studentName ?? 'Occupied' : b.status === 'available' ? 'Free' : b.unavailableReason || 'Blocked');

/** One room with its beds. With `onBed`, each bed can be tapped. */
export function RoomCard({ room: r, onBed, footer }: { room: RoomWithBeds; onBed?: (b: BedView) => void; footer?: ReactNode }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
        <Strong>Room {r.number}</Strong>
        {r.status === 'maintenance' && <Badge label="Under maintenance" tone="warn" />}
      </View>
      <Body muted>Floor {r.floor} · {humanize(r.type)} · {inr(r.rent)} a bed{r.ac ? ' · AC' : ''}{r.attachedBath ? ' · attached bath' : ''}</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>
        {r.beds.map((b) => (
          <Pressable key={b.id} disabled={!onBed} onPress={() => onBed?.(b)} accessibilityRole={onBed ? 'button' : undefined}
            accessibilityLabel={`Room ${r.number}, bed ${b.label}, ${bedText(b)}`}
            style={({ pressed }) => ({ backgroundColor: BED_TONE[b.status].bg, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 8, minHeight: 48, minWidth: '45%', flexGrow: 1, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ color: BED_TONE[b.status].fg, fontWeight: '700' }}>Bed {b.label}</Text>
            <Text style={{ color: BED_TONE[b.status].fg }} numberOfLines={1}>{bedText(b)}</Text>
          </Pressable>
        ))}
      </View>
      {footer}
    </Card>
  );
}
