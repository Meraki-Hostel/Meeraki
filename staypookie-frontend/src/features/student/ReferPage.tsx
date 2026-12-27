import { Copy, MessageCircle } from 'lucide-react';
import { services } from '@/services';
import { useQuery } from '@/hooks/useQuery';
import { useToast } from '@/app/providers/ToastProvider';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, buttonClass } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState, QueryBoundary, Skeleton } from '@/components/ui/States';
import { formatDate, formatINR } from '@/lib/format';

export function StudentReferPage() {
  const toast = useToast();
  const q = useQuery(() => services.referrals.mine(), []);
  return (
    <>
      <PageHeader title="Refer a friend" subtitle="Bring a friend to your hostel and get money off your rent." />
      <QueryBoundary query={q} skeleton={<Skeleton className="h-64" />}>
        {(r) => {
          const link = r.link ?? '';
          const copy = async () => { try { await navigator.clipboard.writeText(link); toast.success('Link copied.'); } catch { toast.error("Couldn't copy the link. Select it and copy it instead."); } };
          return (
            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="p-5">
                {!r.active ? <EmptyState title="No referral offer right now" message={`${r.hostelName} is not giving referral rewards at the moment.`} /> : (
                  <>
                    <CardHeader title={`Get ${formatINR(r.reward)} off your rent`} subtitle="For each friend who moves in through your link." />
                    <p className="mt-4 select-all break-all rounded-xl bg-sand/60 px-3 py-2 text-sm">{link}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <a className={buttonClass('primary')} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`I live at ${r.hostelName}. Rooms, prices and photos: ${link}`)}`}><MessageCircle className="size-4" aria-hidden />Share on WhatsApp</a>
                      <Button variant="secondary" icon={<Copy className="size-4" />} onClick={() => void copy()}>Copy link</Button>
                    </div>
                    <ol className="mt-5 list-decimal space-y-1.5 pl-5 text-sm text-bark">
                      <li>Your friend opens the link and fills in the form with their own details.</li>
                      <li>They move in and pay their first rent in full.</li>
                      <li>{formatINR(r.reward)} comes off your rent. If it is more than you owe, the rest comes off your next rent.</li>
                    </ol>
                    <p className="mt-4 text-xs text-dust">Only for friends who are new to the hostel and have not asked before. Rewards you have not used end when you move out.</p>
                  </>
                )}
              </Card>
              <Card className="p-5">
                <CardHeader title="Your referrals" subtitle={r.earned ? `${formatINR(r.earned)} earned${r.left ? `, ${formatINR(r.left)} waiting for your next rent` : ''}` : undefined} />
                {r.friends.length === 0 ? <p className="py-6 text-sm text-dust">Nobody has asked through your link yet.</p> : (
                  <ul className="mt-3 divide-y divide-line/70">
                    {r.friends.map((f, i) => (
                      <li key={i} className="flex items-center gap-3 py-3 text-sm">
                        <div className="flex-1"><p className="font-medium">Asked on {formatDate(f.askedOn)}</p><p className="text-xs text-dust">{f.rewardGiven ? `${formatINR(f.reward)} earned` : f.status === 'moved_in' ? `${formatINR(f.reward)} once their first rent is paid` : `${formatINR(f.reward)} if they move in`}</p></div>
                        <StatusBadge kind="enquiry" value={f.status} />
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-xs text-dust">Names are not shown, to protect your friends&apos; privacy.</p>
              </Card>
            </div>
          );
        }}
      </QueryBoundary>
    </>
  );
}
