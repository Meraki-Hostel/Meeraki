import { useState } from 'react';
import { services } from '@/services';
import type { HostelReview } from '@/types/domain';
import { useQuery } from '@/hooks/useQuery';
import { useMutation } from '@/hooks/useMutation';
import { useConfirm } from '@/app/providers/ConfirmProvider';
import { ReviewItem } from '@/components/domain/ReviewItem';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Switch, Textarea } from '@/components/ui/Field';

/** Owner: show residents' reviews on the public page, all or none, and reply to them. */
export function ReviewsCard({ propertyId }: { propertyId: string }) {
  const confirm = useConfirm();
  const q = useQuery(() => services.reviews.forProperty(propertyId), [propertyId]);
  const turn = useMutation((on: boolean) => services.reviews.setOn(propertyId, on), { success: (r) => (r.on ? 'Reviews are on.' : 'Reviews are no longer shown.') });
  const r = q.data;
  // Not offered on this server yet, so there is nothing for the owner to decide.
  if (!r?.enabled) return null;

  const change = async (on: boolean) => {
    const ok = await confirm(on
      ? { title: 'Show reviews on your page?', message: 'Every resident is asked, not only the happy ones, and bad reviews are shown too. You can reply, but you can’t change or remove a review.', confirmLabel: 'Show reviews' }
      : { title: 'Stop showing reviews?', message: 'All reviews leave your page. They come back if you turn this on again.', confirmLabel: 'Stop showing', tone: 'danger' });
    if (ok) void turn.run(on);
  };
  return (
    <Card className="p-5">
      <CardHeader title="Reviews" subtitle="Written by people who live or have lived here. You see what visitors see, without names." action={<Badge tone={r.on ? 'moss' : 'neutral'}>{r.on ? 'On' : 'Off'}</Badge>} />
      <div className="mt-3"><Switch label="Show reviews on the public page" checked={r.on} disabled={turn.pending} onChange={(on) => void change(on)} /></div>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-bark">
        <li>All reviews are shown or none. You can reply to each one.</li>
        <li>An average is shown once there are {r.minForAverage}.</li>
        <li>Don&apos;t offer money, gifts or favours for a review, or push anyone to write or change one.</li>
        <li>Abusive or false? Use &ldquo;Report this review&rdquo; on the page. Our team checks it. <a href="/review-rules" target="_blank" rel="noopener" className="font-medium text-clay-600 underline">Review rules</a></li>
      </ul>
      {r.count > 0 ? <ul className="mt-5 divide-y divide-line border-t border-line pt-4">{r.items.map((x) => <ReviewItem key={x.id} review={x}><Reply review={x} /></ReviewItem>)}</ul>
        : r.on && <p className="mt-4 text-sm text-dust">No reviews yet.</p>}
    </Card>
  );
}

function Reply({ review }: { review: HostelReview }) {
  const [text, setText] = useState<string | null>(null);
  const save = useMutation((t: string) => services.reviews.reply(review.id, t), { success: 'Reply saved.', onSuccess: () => setText(null) });
  if (text === null) return <Button size="sm" variant="ghost" className="mt-2" onClick={() => setText(review.reply ?? '')}>{review.reply ? 'Edit reply' : 'Reply'}</Button>;
  return (
    <form noValidate className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); void save.run(text); }}>
      <Textarea label="Your public reply" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} error={save.fieldErrors.reply}
        hint={review.reply ? 'Leave it empty to take your reply away.' : 'Anyone can read this. Don’t name the resident or share anything about them.'} />
      <div className="flex gap-2"><Button size="sm" type="submit" disabled={!review.reply && !text.trim()} loading={save.pending}>Save reply</Button><Button size="sm" variant="ghost" onClick={() => setText(null)}>Cancel</Button></div>
    </form>
  );
}
