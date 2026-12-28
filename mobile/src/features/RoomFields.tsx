import { Select } from '@/components/Select';
import { Columns, Field, Toggle } from '@/components/ui';
import type { RoomType } from '@/contract/domain';
import type { Errors, RoomForm } from '@/lib/forms';
import { BEDS_IN, ROOM_TYPES } from '@/lib/labels';

/** The fields of one room, used when adding several and when editing one. */
export function RoomFields({ value: f, onChange, errors: e }: { value: RoomForm; onChange: (patch: Partial<RoomForm>) => void; errors: Errors }) {
  return (
    <>
      <Columns>
        <Field label="Room number" value={f.number} onChangeText={(number) => onChange({ number })} error={e.number} placeholder="205" />
        <Field label="Floor" value={f.floor} onChangeText={(floor) => onChange({ floor })} error={e.floor} hint="0 is ground" keyboardType="number-pad" />
      </Columns>
      <Select<RoomType> label="Sharing" value={f.type} onChange={(type) => onChange({ type })} error={e.type}
        options={ROOM_TYPES.map((t) => ({ ...t, label: `${t.label} (${BEDS_IN[t.value]} ${BEDS_IN[t.value] === 1 ? 'bed' : 'beds'})` }))} />
      <Field label="Rent per bed (₹ a month)" value={f.rent} onChangeText={(rent) => onChange({ rent })} error={e.rent} keyboardType="number-pad" />
      <Toggle label="Air-conditioned" value={f.ac} onChange={(ac) => onChange({ ac })} />
      <Toggle label="Attached bathroom" value={f.attachedBath} onChange={(attachedBath) => onChange({ attachedBath })} />
    </>
  );
}
