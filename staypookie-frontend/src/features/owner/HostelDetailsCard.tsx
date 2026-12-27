import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { services } from '@/services';
import type { HostelCharge, HostelChargeItem, HostelChargeKind, HostelDetails, HostelPage } from '@/types/domain';
import { useMutation } from '@/hooks/useMutation';
import { useToast } from '@/app/providers/ToastProvider';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, IconButton } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { formatDate } from '@/lib/format';

const USUAL: Array<{ item: HostelChargeItem; label: string }> = [
  { item: 'electricity', label: 'Electricity' }, { item: 'food', label: 'Food' }, { item: 'laundry', label: 'Laundry' }, { item: 'maintenance', label: 'Maintenance' },
];
const KINDS: Array<{ value: HostelChargeKind; label: string }> = [
  { value: 'included', label: 'Included in rent' }, { value: 'monthly', label: 'Extra, everyone pays monthly' }, { value: 'metered', label: 'Extra, depends on use' },
  { value: 'optional', label: 'Optional, monthly' }, { value: 'one_time', label: 'Paid once on joining' }, { value: 'not_offered', label: 'Not available' },
];
const PRICED: HostelChargeKind[] = ['monthly', 'optional', 'one_time'];

/** A charge while it is being typed: amounts are text, and `kind` is empty until chosen. */
interface Draft { item: HostelChargeItem; label: string; kind: HostelChargeKind | ''; amount: string; note: string }
const toDraft = (c: HostelCharge): Draft => ({ ...c, amount: c.amount === undefined ? '' : String(c.amount) });
const number = (s: string) => (s.trim() === '' ? undefined : Number(s));

/** Owner: price list, deposit rules and the section for parents. */
export function HostelDetailsCard({ page }: { page: HostelPage }) {
  const d = page.details;
  const toast = useToast();
  const [charges, setCharges] = useState<Draft[]>(() => [
    ...USUAL.map(({ item }) => { const c = d.charges.find((x) => x.item === item); return c ? toDraft(c) : { item, label: '', kind: '' as const, amount: '', note: '' }; }),
    ...d.charges.filter((c) => c.item === 'other').map(toDraft),
  ]);
  const [f, setF] = useState({
    depositAmount: d.depositAmount === undefined ? '' : String(d.depositAmount), depositRule: d.depositRule, noticeDays: d.noticeDays === undefined ? '' : String(d.noticeDays),
    wardenName: d.wardenName, wardenPhone: d.wardenPhone, entryTimings: d.entryTimings, safety: d.safety.join('\n'), foodMenu: d.foodMenu, licenceNumber: d.licenceNumber,
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const change = (i: number, patch: Partial<Draft>) => setCharges((list) => list.map((c, n) => (n === i ? { ...c, ...patch } : c)));
  const save = useMutation((input: HostelDetails) => services.hostelPages.saveDetails(page.propertyId, input), { success: 'Prices and rules saved.' });

  // The API numbers only the charges that were sent, so its messages are matched back to the rows on screen.
  const sent = charges.map((c, i) => ({ c, i })).filter(({ c }) => c.kind !== '');
  const errorAt = (i: number, field: string) => { const n = sent.findIndex((s) => s.i === i); return n < 0 ? undefined : save.fieldErrors[`charges.${n}.${field}`]; };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const unpaid = charges.find((c) => c.item === 'other' && c.kind === '');
    if (unpaid) { toast.error('Choose how each extra charge is paid, or remove it.'); return; }
    await save.run({
      charges: sent.map(({ c }) => ({ item: c.item, label: c.label, kind: c.kind as HostelChargeKind, amount: PRICED.includes(c.kind as HostelChargeKind) ? number(c.amount) : undefined, note: c.note })),
      depositAmount: number(f.depositAmount), depositRule: f.depositRule, noticeDays: number(f.noticeDays),
      wardenName: f.wardenName, wardenPhone: f.wardenPhone, entryTimings: f.entryTimings,
      safety: f.safety.split('\n').map((s) => s.trim()).filter(Boolean), foodMenu: f.foodMenu, licenceNumber: f.licenceNumber,
    });
  };
  const err = save.fieldErrors;
  const safetyError = Object.entries(err).find(([k]) => k.startsWith('safety'))?.[1];

  return (
    <Card className="p-5">
      <CardHeader title="Prices, rules and parents" subtitle={`Every charge a resident pays, before they ask. Rent comes from Rooms.${page.detailsUpdatedAt ? ` Last updated ${formatDate(page.detailsUpdatedAt)}.` : ''}`} />
      <form onSubmit={submit} noValidate className="mt-5 space-y-7">
        <fieldset className="space-y-4">
          <legend className="mb-3 font-display text-lg font-semibold">Charges on top of rent</legend>
          {charges.map((c, i) => {
            const name = USUAL.find((u) => u.item === c.item)?.label;
            const priced = PRICED.includes(c.kind as HostelChargeKind);
            return (
              <div key={i} className="grid items-start gap-3 rounded-2xl border border-line bg-white/50 p-3 sm:grid-cols-[1fr_8rem_1fr_auto]">
                <div className="space-y-3">
                  {!name && <Input label="Charge" maxLength={60} value={c.label} onChange={(e) => change(i, { label: e.target.value })} error={errorAt(i, 'label')} placeholder="e.g. Wi-Fi" />}
                  <Select label={name ?? 'How it is paid'} value={c.kind} placeholder="Choose" onChange={(e) => change(i, { kind: e.target.value as HostelChargeKind | '' })} options={KINDS} />
                </div>
                {priced ? <Input label="Amount (₹)" type="number" min={1} inputMode="numeric" value={c.amount} onChange={(e) => change(i, { amount: e.target.value })} error={errorAt(i, 'amount')} /> : <span className="hidden sm:block" />}
                <Input label={c.kind === 'metered' ? 'How it is worked out' : 'Note (optional)'} maxLength={200} value={c.note} onChange={(e) => change(i, { note: e.target.value })} error={errorAt(i, 'note')} placeholder={c.kind === 'metered' ? 'e.g. ₹9 per unit, room meter' : ''} />
                {name ? <span className="hidden w-8 sm:block" /> : <IconButton size="sm" className="sm:mt-6" label={`Remove ${c.label || 'charge'}`} onClick={() => setCharges((list) => list.filter((_, n) => n !== i))}><Trash2 className="size-4" /></IconButton>}
              </div>
            );
          })}
          {err.charges && <p className="text-xs font-medium text-brick" role="alert">{err.charges}</p>}
          {charges.length < 20 && <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setCharges((l) => [...l, { item: 'other', label: '', kind: '', amount: '', note: '' }])}>Add another charge</Button>}
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-display text-lg font-semibold">Deposit and leaving</legend>
          <Input label="Deposit (₹)" type="number" min={0} inputMode="numeric" value={f.depositAmount} onChange={set('depositAmount')} error={err.depositAmount} hint="Enter 0 if you don't take one" />
          <Input label="Notice period (days)" type="number" min={0} max={180} inputMode="numeric" value={f.noticeDays} onChange={set('noticeDays')} error={err.noticeDays} />
          <Textarea className="sm:col-span-2" label="When is the deposit returned, and what can be deducted?" rows={3} maxLength={600} value={f.depositRule} onChange={set('depositRule')} error={err.depositRule} />
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 font-display text-lg font-semibold">For parents</legend>
          <Input label="Warden's name" maxLength={80} value={f.wardenName} onChange={set('wardenName')} error={err.wardenName} hint="Shown to everyone. Ask them first." />
          <Input label="Warden's phone" inputMode="tel" value={f.wardenPhone} onChange={set('wardenPhone')} error={err.wardenPhone} />
          <Input className="sm:col-span-2" label="Entry timings" maxLength={200} value={f.entryTimings} onChange={set('entryTimings')} error={err.entryTimings} placeholder="e.g. Gate closes at 10 pm. Late entry with a parent's call." />
          <Textarea label="Safety, one per line" rows={4} value={f.safety} onChange={set('safety')} error={safetyError} placeholder={'CCTV at the gate and corridors\nGuard at night'} hint="Only what is really there" />
          <Textarea label="Food menu" rows={4} maxLength={1500} value={f.foodMenu} onChange={set('foodMenu')} error={err.foodMenu} />
          <Input label="Licence or registration number (optional)" maxLength={80} value={f.licenceNumber} onChange={set('licenceNumber')} error={err.licenceNumber} />
        </fieldset>
        <Button type="submit" loading={save.pending}>Save prices and rules</Button>
      </form>
    </Card>
  );
}
