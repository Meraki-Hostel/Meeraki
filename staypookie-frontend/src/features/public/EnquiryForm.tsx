import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { services } from '@/services';
import type { EnquiryBy, PublicHostel } from '@/types/domain';
import { useMutation } from '@/hooks/useMutation';
import { useForm } from '@/hooks/misc';
import { Button } from '@/components/ui/Button';
import { Input, RadioGroup, Select } from '@/components/ui/Field';
import { upcomingMonths } from '@/lib/clock';
import { formatPeriod, formatPhone } from '@/lib/format';
import { rules, validate } from '@/lib/validation';

/** Asks only for what the hostel needs to call back. */
export function EnquiryForm({ hostel, source, referral }: { hostel: PublicHostel; source: 'page' | 'qr'; referral?: string }) {
  const { values: f, errors, setErrors, set } = useForm({ name: '', phone: '', filledBy: '' as EnquiryBy | '', moveInMonth: '', budget: '', website: '' });
  const [sent, setSent] = useState(false);
  const send = useMutation(services.enquiries.send, { onSuccess: () => setSent(true), toastErrors: false });
  const err = (k: keyof typeof f) => errors[k] ?? send.fieldErrors[k];

  if (sent) {
    return (
      <div role="status" className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-moss" aria-hidden />
        <div><p className="font-semibold">Enquiry sent to {hostel.name}</p><p className="mt-1 text-sm text-bark">The hostel will contact you on {formatPhone(f.phone)}. In a hurry? Call them on {formatPhone(hostel.phone)}.</p></div>
      </div>
    );
  }

  const submit = () => {
    const found = validate(f, {
      name: [rules.required('Your name'), rules.minLength(2, 'Your name')], phone: [rules.required('Mobile number'), rules.phone()],
      budget: [rules.positive('Budget'), rules.integer('Budget')],
    });
    if (!f.filledBy) found.filledBy = 'Choose one';
    setErrors(found);
    if (Object.keys(found).length) return;
    void send.run(hostel.slug, { name: f.name, phone: f.phone, filledBy: f.filledBy as EnquiryBy, moveInMonth: f.moveInMonth || undefined, budget: Number(f.budget) || undefined, source, ref: referral, website: f.website || undefined });
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} className="grid gap-4 sm:grid-cols-2">
      <RadioGroup<EnquiryBy | ''> className="sm:col-span-2" inline label="Who is asking?" name="filledBy" value={f.filledBy} onChange={(v) => set('filledBy', v)} error={err('filledBy')}
        options={[{ value: 'adult', label: 'I am 18 or older' }, { value: 'parent', label: 'I am the parent' }]} />
      <p className="-mt-2 text-xs text-dust sm:col-span-2">Under 18? Please ask a parent to fill this in with their own name and number.</p>
      <Input label={f.filledBy === 'parent' ? 'Parent’s name' : 'Your name'} required autoComplete="name" maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} error={err('name')} />
      <Input label={f.filledBy === 'parent' ? 'Parent’s mobile number' : 'Mobile number'} required inputMode="tel" autoComplete="tel" maxLength={16} value={f.phone} onChange={(e) => set('phone', e.target.value)} error={err('phone')} placeholder="98765 43210" />
      <Select label="Move-in month" placeholder="Not sure yet" value={f.moveInMonth} onChange={(e) => set('moveInMonth', e.target.value)} error={err('moveInMonth')} options={upcomingMonths(12).map((m) => ({ value: m, label: formatPeriod(m) }))} />
      <Input label="Budget per month (₹)" type="number" min={0} inputMode="numeric" value={f.budget} onChange={(e) => set('budget', e.target.value)} error={err('budget')} hint="Optional" />
      {/* Only form-filling bots see this field. */}
      <div className="absolute -left-[9999px]" aria-hidden><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set('website', e.target.value)} /></label></div>
      {referral && <p className="text-sm text-bark sm:col-span-2">A resident shared this page with you. If you move in, they may get money off their rent. Your rent stays the same, and they are not told your name.</p>}
      <div className="sm:col-span-2">
        {send.error && !Object.keys(send.fieldErrors).length && <p role="alert" className="mb-3 text-sm font-medium text-brick">{send.error}</p>}
        <Button type="submit" size="lg" loading={send.pending}>Send enquiry</Button>
        <p className="mt-3 text-xs text-dust">By sending this, you agree that {hostel.name} may call or message you about a bed. Your details go to this hostel only. <a href="/privacy#enquiries" className="underline">Privacy policy</a></p>
      </div>
    </form>
  );
}
