import { Check } from 'lucide-react';
import { services } from '@/services';
import type { PlanUsage } from '@/services/interfaces';
import type { MonthlyBedCount, Pricing } from '@/types/domain';
import { useQuery } from '@/hooks/useQuery';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { QueryBoundary } from '@/components/ui/States';
import { formatDateShort, formatINR, formatNumber, formatPeriod } from '@/lib/format';

const INCLUDED = [
  'Properties, rooms and beds',
  'Student records and documents',
  'Rent ledger, receipts and reminders',
  'Online rent, once your payout account is verified',
  'Complaints and maintenance',
  'Leave and visitors',
  'Notices, events and feedback',
  'Staff and inventory',
  'Emergency alerts from students',
  'Analytics and CSV exports',
];

const beds = (n: number) => `${formatNumber(n)} ${n === 1 ? 'bed' : 'beds'}`;

/** The steps from occupied beds to the amount the API returned. */
function amountSteps(occupied: number, p: Pricing): Array<[string, number]> {
  const first = Math.min(occupied, p.firstBeds);
  const rest = occupied - first;
  const steps: Array<[string, number]> = [[`${beds(first)} × ${formatINR(p.firstRate)}`, first * p.firstRate]];
  if (rest > 0) steps.push([`${beds(rest)} × ${formatINR(p.nextRate)}`, rest * p.nextRate]);
  return steps;
}

export function PlansPage() {
  const q = useQuery(() => services.settings.planUsage(), []);
  return (
    <>
      <PageHeader title="Plan" subtitle="One price for all your properties, with every feature included." />
      <QueryBoundary query={q}>{(u) => <Plan u={u} />}</QueryBoundary>
    </>
  );
}

function Plan({ u }: { u: PlanUsage }) {
  const p = u.pricing;
  const steps = amountSteps(u.occupiedBeds, p);
  const minimumApplies = steps.reduce((sum, [, amount]) => sum + amount, 0) < p.minimum;

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-[13px] text-dust">Estimate for today’s occupied beds</p>
          {u.monthlyAmount === null ? (
            <>
              <p className="mt-1 text-2xl font-semibold text-espresso">Price agreed with you</p>
              <p className="mt-2 text-sm text-bark">You have {beds(u.occupiedBeds)} occupied. Above {beds(p.customAbove)} we agree the price with you directly.</p>
            </>
          ) : (
            <>
              <p className="mt-1"><span className="font-display text-3xl font-semibold tabular-nums text-espresso">{formatINR(u.monthlyAmount)}</span><span className="text-sm text-dust"> a month</span></p>
              <dl className="mt-4 space-y-1.5 text-sm">
                {steps.map(([label, amount]) => (
                  <div key={label} className="flex justify-between gap-3"><dt className="text-bark">{label}</dt><dd className="tabular-nums">{formatINR(amount)}</dd></div>
                ))}
                {minimumApplies && <div className="flex justify-between gap-3"><dt className="text-bark">Monthly minimum applies</dt><dd className="tabular-nums">{formatINR(p.minimum)}</dd></div>}
              </dl>
            </>
          )}
          <p className="mt-4 text-xs text-dust">Nothing is charged through the app.</p>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <CardHeader title="Occupied beds" subtitle="Added together across your properties. Empty beds are free." />
          {u.properties.length === 0 ? (
            <p className="mt-4 text-sm text-bark">You have no properties yet.</p>
          ) : (
            <div className="scroll-thin relative mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Occupied beds in each property</caption>
                <thead><tr className="text-xs font-semibold text-bark"><th scope="col" className="py-2 pr-3 text-left">Property</th><th scope="col" className="px-3 py-2 text-right">Occupied</th><th scope="col" className="py-2 pl-3 text-right">All beds</th></tr></thead>
                <tbody>
                  {u.properties.map((r) => (
                    <tr key={r.id} className="border-t border-line/70">
                      <th scope="row" className="py-2.5 pr-3 text-left font-normal">{r.name}</th>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(r.occupiedBeds)}</td>
                      <td className="py-2.5 pl-3 text-right tabular-nums text-dust">{formatNumber(r.totalBeds)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line font-semibold">
                    <th scope="row" className="py-2.5 pr-3 text-left">Total</th>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(u.occupiedBeds)}</td>
                    <td className="py-2.5 pl-3 text-right tabular-nums text-dust">{formatNumber(u.properties.reduce((sum, r) => sum + r.totalBeds, 0))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      </div>

      <PastMonths months={u.months} />

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <CardHeader title="How the price works" />
          <dl className="mt-4 space-y-3 text-sm">
            <Rate label={`Beds 1 to ${formatNumber(p.firstBeds)}`} value={`${formatINR(p.firstRate)} each`} />
            <Rate label={`Every bed after ${formatNumber(p.firstBeds)}`} value={`${formatINR(p.nextRate)} each`} />
            <Rate label="Monthly minimum" value={formatINR(p.minimum)} />
            <Rate label={`Over ${beds(p.customAbove)}`} value="Agreed with you" />
          </dl>
          <p className="mt-4 text-xs text-dust">Prices are per occupied bed, per month.</p>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <CardHeader title="Included" subtitle="There is no limit on properties, rooms or staff." />
          <ul className="mt-4 grid gap-2.5 text-sm sm:grid-cols-2">
            {INCLUDED.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-moss" aria-hidden />{f}</li>)}
          </ul>
        </Card>
      </div>
    </>
  );
}

/** What a saved month comes to, in words when it is not charged at its amount. */
function monthAmount(m: MonthlyBedCount): string {
  if (m.status === 'exempt') return 'Not charged';
  if (m.status === 'free') return 'Free period';
  if (m.amount === null) return 'Agreed with you';
  return formatINR(m.amount);
}

function PastMonths({ months }: { months: MonthlyBedCount[] }) {
  return (
    <Card className="mt-5 p-5">
      <CardHeader title="Past months" subtitle="Occupied beds are counted on the 1st of each month and saved. A saved month does not change later." />
      {months.length === 0 ? (
        <p className="mt-4 text-sm text-bark">Nothing saved yet. Your first month is counted on the 1st after you join.</p>
      ) : (
        <div className="scroll-thin relative mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Occupied beds and amount for each saved month</caption>
            <thead><tr className="text-xs font-semibold text-bark"><th scope="col" className="py-2 pr-3 text-left">Month</th><th scope="col" className="px-3 py-2 text-left">By property</th><th scope="col" className="px-3 py-2 text-right">Occupied</th><th scope="col" className="py-2 pl-3 text-right">Amount</th></tr></thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.period} className="border-t border-line/70 align-top">
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                    {formatPeriod(m.period)}
                    {!m.countedOn.endsWith('-01') && <span className="block text-xs text-dust">Counted on {formatDateShort(m.countedOn)}</span>}
                  </th>
                  <td className="px-3 py-2.5 text-bark">{m.properties.length ? m.properties.map((p) => `${p.name} ${formatNumber(p.occupiedBeds)}`).join(' · ') : 'No properties'}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(m.occupiedBeds)}</td>
                  <td className="py-2.5 pl-3 text-right tabular-nums">{monthAmount(m)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Rate({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><dt className="text-bark">{label}</dt><dd className="font-medium tabular-nums text-espresso">{value}</dd></div>;
}
