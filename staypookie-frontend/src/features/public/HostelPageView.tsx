import type { ReactNode } from 'react';
import { BedDouble, Check, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { PropertyType, PublicHostel, PublicPhoto, PublicRoomType, RoomType } from '@/types/domain';
import { Card } from '@/components/ui/Card';
import { buttonClass } from '@/components/ui/Button';
import { formatDateTime, formatINR, formatPeriod, formatPhone } from '@/lib/format';
import { isIndianPhone, normalizePhone } from '@/lib/validation';
import { cn } from '@/lib/cn';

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

/** The public page itself. Used by the live page and by the owner's preview, so both always match. */
export function HostelPageView({ hostel }: { hostel: PublicHostel }) {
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

      {hostel.amenities.length > 0 && (
        <Section title="Amenities">
          <ul className="grid gap-2 text-[15px] sm:grid-cols-2">
            {hostel.amenities.map((a) => <li key={a} className="flex items-center gap-2"><Check className="size-4 text-moss" aria-hidden />{a}</li>)}
          </ul>
        </Section>
      )}
    </div>
  );
}
