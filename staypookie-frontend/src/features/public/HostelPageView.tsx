import type { ReactNode } from 'react';
import { BedDouble, Check, FileText, MapPin, MessageCircle, Phone } from 'lucide-react';
import { services } from '@/services';
import type { HostelCharge, PropertyType, PublicHostel, PublicPhoto, PublicRoomType, RoomType } from '@/types/domain';
import { Card } from '@/components/ui/Card';
import { buttonClass } from '@/components/ui/Button';
import { formatDate, formatDateTime, formatINR, formatPeriod, formatPhone } from '@/lib/format';
import { isIndianPhone, normalizePhone } from '@/lib/validation';
import { cn } from '@/lib/cn';
import { EnquiryForm } from './EnquiryForm';
import { HostelReviews } from './HostelReviews';

const FOR: Record<PropertyType, string> = { boys: 'Boys hostel', girls: 'Girls hostel', coed: 'Co-ed hostel' };
const ROOM: Record<RoomType, string> = { single: 'Single room', double: 'Double sharing', triple: 'Triple sharing', quad: 'Four sharing' };

const roomName = (r: PublicRoomType) => [ROOM[r.type], r.ac ? 'AC' : 'non-AC', r.attachedBath ? 'attached bathroom' : null].filter(Boolean).join(' · ');
const rent = (r: PublicRoomType) => (r.rentFrom === r.rentTo ? formatINR(r.rentFrom) : `${formatINR(r.rentFrom)} – ${formatINR(r.rentTo)}`);
/** Owners often type the city into the street address already; don't show it twice. */
const fullAddress = (h: PublicHostel) => (h.address.toLowerCase().includes(h.city.toLowerCase()) ? `${h.address} ${h.pincode}` : `${h.address}, ${h.city} ${h.pincode}`);
const beds = (n: number) => (n === 0 ? 'Full' : `${n} ${n === 1 ? 'bed' : 'beds'} free`);

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="p-5 sm:p-6"><h2 className="text-xl font-semibold">{title}</h2><div className="mt-4">{children}</div></Card>;
}

/** Call and WhatsApp. WhatsApp needs a mobile number, so it is left out for a landline. */
function ContactButtons({ hostel, className }: { hostel: PublicHostel; className?: string }) {
  const text = encodeURIComponent(`Hi, I saw ${hostel.name} on StayPookie. Is a bed available?`);
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      <a href={`tel:${hostel.phone.replace(/[^\d+]/g, '')}`} className={buttonClass('primary', 'lg')}><Phone className="size-4" aria-hidden />Call {formatPhone(hostel.phone)}</a>
      {isIndianPhone(hostel.phone) && (
        <a href={`https://wa.me/91${normalizePhone(hostel.phone)}?text=${text}`} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'lg')}>
          <MessageCircle className="size-4" aria-hidden />Chat on WhatsApp
        </a>
      )}
    </div>
  );
}

const added = (p: PublicPhoto) => `Added ${formatPeriod(p.addedOn.slice(0, 7))}`;

/** Cover first, then the rest. Each opens full size; the month tells visitors how old it is. */
function Gallery({ name, photos }: { name: string; photos: PublicPhoto[] }) {
  if (!photos.length) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3" aria-label={`Photos of ${name}`}>
      {photos.map((p, i) => (
        <li key={p.large} className={cn('min-w-0', i === 0 && 'col-span-2 sm:col-span-3')}>
          <a href={p.large} target="_blank" rel="noopener noreferrer" className="block">
            <img src={i === 0 ? p.large : p.small} alt={p.caption || `${name}, photo ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} decoding="async"
              className={cn('w-full rounded-2xl border border-line bg-sand object-cover', i === 0 ? 'aspect-[16/9]' : 'aspect-[4/3]')} />
          </a>
          <p className="mt-1 px-1 text-xs text-dust">{p.caption ? <><span className="text-bark">{p.caption}</span> · </> : null}{added(p)}</p>
        </li>
      ))}
    </ul>
  );
}

const NOT_GIVEN = <span className="text-dust">Not provided. Ask the hostel.</span>;
const CHARGE: Record<HostelCharge['item'], string> = { electricity: 'Electricity', food: 'Food', laundry: 'Laundry', maintenance: 'Maintenance', other: 'Other' };
const price = (c: HostelCharge) => {
  switch (c.kind) {
    case 'included': return 'Included in rent';
    case 'monthly': return `${formatINR(c.amount ?? 0)} a month, everyone pays`;
    case 'metered': return 'By use';
    case 'optional': return `${formatINR(c.amount ?? 0)} a month, only if you want it`;
    case 'one_time': return `${formatINR(c.amount ?? 0)} once, when you join`;
    case 'not_offered': return 'Not available here';
  }
};
const range = (a: number, b: number) => (a === b ? formatINR(a) : `${formatINR(a)} – ${formatINR(b)}`);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid gap-0.5 py-3 first:pt-0 last:pb-0 sm:grid-cols-[11rem_1fr] sm:gap-4"><dt className="text-sm font-medium text-dust">{label}</dt><dd className="whitespace-pre-line text-[15px]">{children}</dd></div>;
}

/** The questions behind most disputes: what is extra, and when does the deposit come back. */
function FullCost({ hostel }: { hostel: PublicHostel }) {
  const d = hostel.details;
  const metered = d.charges.filter((c) => c.kind === 'metered').map((c) => (c.label || CHARGE[c.item]).toLowerCase());
  const usual = (['electricity', 'food', 'laundry', 'maintenance'] as const).map((item) => ({ item, charge: d.charges.find((c) => c.item === item) }));
  const totals = hostel.roomTypes.filter((r) => r.totalFrom !== undefined && r.totalTo !== undefined);
  return (
    <Section title="Full monthly cost">
      {totals.length > 0 && (
        <div className="mb-5 rounded-2xl bg-sand/60 p-4">
          <p className="text-sm font-medium text-bark">Rent plus every fixed charge, per bed</p>
          <ul className="mt-2 space-y-1.5">
            {totals.map((r) => <li key={roomName(r)} className="flex flex-wrap justify-between gap-x-4 text-[15px]"><span>{roomName(r)}</span><span className="font-semibold tabular-nums">{range(r.totalFrom!, r.totalTo!)}</span></li>)}
          </ul>
          {metered.length > 0 && <p className="mt-3 text-sm text-bark">Plus {metered.join(' and ')}, which depends on use.</p>}
        </div>
      )}
      <dl className="divide-y divide-line">
        {usual.map(({ item, charge }) => <Row key={item} label={CHARGE[item]}>{charge ? <>{price(charge)}{charge.note && <span className="block text-sm text-dust">{charge.note}</span>}</> : NOT_GIVEN}</Row>)}
        {d.charges.filter((c) => c.item === 'other').map((c, i) => <Row key={i} label={c.label}>{price(c)}{c.note && <span className="block text-sm text-dust">{c.note}</span>}</Row>)}
        <Row label="Deposit">{d.depositAmount === undefined ? NOT_GIVEN : d.depositAmount === 0 ? 'No deposit' : <span className="font-semibold">{formatINR(d.depositAmount)}</span>}</Row>
        {d.depositAmount !== 0 && <Row label="Deposit refund">{d.depositRule || NOT_GIVEN}</Row>}
        <Row label="Notice to leave">{d.noticeDays === undefined ? NOT_GIVEN : d.noticeDays === 0 ? 'No notice needed' : `${d.noticeDays} days`}</Row>
      </dl>
      {hostel.detailsUpdatedAt && <p className="mt-4 text-xs text-dust">Prices and rules last updated by the hostel on {formatDate(hostel.detailsUpdatedAt)}.</p>}
    </Section>
  );
}

function ForParents({ hostel, agreementUrl }: { hostel: PublicHostel; agreementUrl?: string }) {
  const d = hostel.details;
  return (
    <Section title="For parents">
      <dl className="divide-y divide-line">
        <Row label="Warden">{d.wardenName || d.wardenPhone ? <>{d.wardenName}{d.wardenPhone && <a href={`tel:${d.wardenPhone.replace(/[^\d+]/g, '')}`} className="block font-medium text-clay-700 hover:underline">{formatPhone(d.wardenPhone)}</a>}</> : NOT_GIVEN}</Row>
        <Row label="Entry timings">{d.entryTimings || NOT_GIVEN}</Row>
        <Row label="Safety">{d.safety.length ? <ul className="list-disc space-y-1 pl-5">{d.safety.map((s) => <li key={s}>{s}</li>)}</ul> : NOT_GIVEN}</Row>
        <Row label="Food menu">{d.foodMenu || NOT_GIVEN}</Row>
        {d.licenceNumber && <Row label="Licence number">{d.licenceNumber}<span className="block text-sm text-dust">Given by the hostel. StayPookie has not checked it.</span></Row>}
        <Row label="Sample agreement">
          {!hostel.hasAgreement ? NOT_GIVEN : agreementUrl
            ? <a href={agreementUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-clay-700 hover:underline"><FileText className="size-4" aria-hidden />Read the agreement (PDF)</a>
            : 'Visitors can open the PDF here.'}
        </Row>
      </dl>
    </Section>
  );
}

/** The public page itself. Used by the live page and by the owner's preview, so both always match. */
export function HostelPageView({ hostel, preview = false, source = 'page', referral }: { hostel: PublicHostel; preview?: boolean; source?: 'page' | 'qr'; referral?: string }) {
  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-7">
        <p className="text-sm font-medium text-clay-700">{FOR[hostel.type]} in {hostel.locality}, {hostel.city}</p>
        <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">{hostel.name}</h1>
        <p className="mt-3 flex items-start gap-2 text-sm text-bark"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{fullAddress(hostel)}</p>
        <p className={cn('mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold', hostel.freeBeds ? 'bg-moss-wash text-moss' : 'bg-sand text-bark')}>
          <BedDouble className="size-4" aria-hidden />{hostel.freeBeds ? `${beds(hostel.freeBeds)} right now` : 'No free beds right now'}
        </p>
        <ContactButtons hostel={hostel} className="mt-5" />
      </Card>

      <div id="enquiry" className="scroll-mt-4">
        <Section title="Ask about a bed">
          {preview ? <p className="text-sm text-dust">Visitors fill in their name, number, move-in month and budget here. It goes to your Enquiries list.</p> : <EnquiryForm hostel={hostel} source={source} referral={referral} />}
        </Section>
      </div>

      <Gallery name={hostel.name} photos={hostel.photos} />

      {hostel.description && <Section title="About"><p className="whitespace-pre-line text-[15px] leading-relaxed text-bark">{hostel.description}</p></Section>}

      <Section title="Rooms and rent">
        {hostel.roomTypes.length === 0 ? <p className="text-sm text-dust">Room details are not listed yet. Contact the hostel to ask.</p> : (
          <ul className="divide-y divide-line">
            {hostel.roomTypes.map((r) => (
              <li key={`${r.type}-${r.ac}-${r.attachedBath}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                <span className="font-medium">{roomName(r)}</span>
                <span className="w-full sm:w-auto sm:text-right">
                  <span className="font-semibold tabular-nums">{rent(r)}</span> <span className="text-sm text-dust">per bed / month</span>
                  <span className={cn('block text-sm', r.freeBeds ? 'font-medium text-moss' : 'text-dust')}>{beds(r.freeBeds)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {hostel.bedsUpdatedAt && <p className="mt-4 text-xs text-dust">Free beds come from the hostel&apos;s own records. Last change: {formatDateTime(hostel.bedsUpdatedAt)}.</p>}
      </Section>

      <FullCost hostel={hostel} />
      <ForParents hostel={hostel} agreementUrl={preview ? undefined : services.hostelPages.publicAgreementUrl(hostel.slug)} />

      {hostel.amenities.length > 0 && (
        <Section title="Amenities">
          <ul className="grid gap-2 text-[15px] sm:grid-cols-2">
            {hostel.amenities.map((a) => <li key={a} className="flex items-center gap-2"><Check className="size-4 text-moss" aria-hidden />{a}</li>)}
          </ul>
        </Section>
      )}

      {hostel.reviews && <Section title="Reviews from residents"><HostelReviews hostelName={hostel.name} reviews={hostel.reviews} preview={preview} /></Section>}
    </div>
  );
}
