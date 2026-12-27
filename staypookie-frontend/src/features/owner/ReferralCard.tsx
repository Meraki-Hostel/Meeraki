import { useState } from 'react';
import { services } from '@/services';
import type { HostelPage } from '@/types/domain';
import { useMutation } from '@/hooks/useMutation';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Switch } from '@/components/ui/Field';
import { formatINR } from '@/lib/format';

/** Owner: money off the rent for residents who bring a friend. Off until an amount is saved. */
export function ReferralCard({ page }: { page: HostelPage }) {
  const [on, setOn] = useState(page.referralReward > 0);
  const [amount, setAmount] = useState(page.referralReward ? String(page.referralReward) : '');
  const [missing, setMissing] = useState(false);
  const save = useMutation((n: number) => services.hostelPages.setReferralReward(page.propertyId, n), {
    success: (p) => (p.referralReward ? `Residents now get ${formatINR(p.referralReward)} off for each friend.` : 'Referral rewards are off.'),
  });
  const submit = () => {
    const bad = on && !(Number(amount) > 0);
    setMissing(bad);
    if (!bad) void save.run(on ? Number(amount) : 0);
  };
  return (
    <Card className="p-5">
      <CardHeader title="Referral rewards" subtitle="Residents share a personal link. When a friend moves in, money comes off the resident's rent."
        action={<Badge tone={page.referralReward ? 'moss' : 'neutral'}>{page.referralReward ? 'On' : 'Off'}</Badge>} />
      <form noValidate className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Switch label="Reward residents who bring a friend" checked={on} onChange={setOn} />
        {on && <Input className="max-w-xs" label="Reward per friend (₹)" type="number" min={1} required value={amount} onChange={(e) => { setAmount(e.target.value); setMissing(false); }} error={missing ? 'Enter an amount' : save.fieldErrors.amount} />}
        <ul className="list-disc space-y-1 pl-5 text-sm text-bark">
          <li>The friend must be new, move in, and pay their first rent in full. Link their enquiry to them when they move in.</li>
          <li>The reward then comes off the resident&apos;s oldest unpaid rent. What is left carries over to the next rent.</li>
          <li>One friend earns one reward. It is not taken back if the friend leaves later.</li>
          <li>A resident who moves out loses rewards that are not used yet.</li>
          <li>If you change the amount, friends who already asked keep the old one.</li>
        </ul>
        {!page.published && <p className="text-sm text-dust">Residents get their link once this page is live.</p>}
        <Button type="submit" loading={save.pending}>Save reward</Button>
      </form>
    </Card>
  );
}
