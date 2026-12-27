import { useState } from 'react';
import { services } from '@/services';
import type { MyReview, ReviewRating } from '@/types/domain';
import { useQuery } from '@/hooks/useQuery';
import { useMutation } from '@/hooks/useMutation';
import { useConfirm } from '@/app/providers/ConfirmProvider';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { StarInput, Stars } from '@/components/ui/Stars';
import { formatDate } from '@/lib/format';

/** Separate from private feedback on purpose: nothing written there ever becomes a review. */
export function PublicReviewCard() {
  const q = useQuery(() => services.reviews.mine(), []);
  if (!q.data || (!q.data.available && !q.data.review)) return null;
  return <Mine key={q.data.review?.createdAt ?? 'new'} mine={q.data} />;
}

function Mine({ mine: { available, hostelName, review } }: { mine: MyReview }) {
  const confirm = useConfirm();
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState<ReviewRating | 0>(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? '');
  const save = useMutation(services.reviews.save, { success: 'Your review is on the hostel’s public page.', onSuccess: () => setWriting(false) });
  const remove = useMutation(services.reviews.remove, { success: 'Your review is deleted.' });
  const askDelete = async () => {
    if (await confirm({ title: 'Delete your review?', message: 'It leaves the public page at once, with any reply from the hostel.', confirmLabel: 'Delete', tone: 'danger' })) void remove.run();
  };
  const removed = review?.removedWhy !== undefined;
  const form = available && !removed && (writing || !review);
  return (
    <Card className="mt-5 p-5">
      <CardHeader title="Public review" subtitle={`Anyone can read this on ${hostelName}’s public page. It is separate from the feedback above, which stays private.`} />
      {review && !form && (
        <div className="mt-4">
          <div className="flex items-center gap-2"><Stars value={review.rating} /><span className="text-xs text-dust">{formatDate(review.createdAt)}</span></div>
          <p className="mt-1 whitespace-pre-line break-words text-sm">{review.comment}</p>
          {review.reply && <p className="mt-3 whitespace-pre-line break-words rounded-xl bg-sand/60 px-3 py-2 text-sm"><strong className="font-medium">The hostel replied:</strong> {review.reply}</p>}
          {removed && <p className="mt-3 rounded-xl bg-amber-wash px-3 py-2 text-sm">StayPookie removed this review after a report: {review.removedWhy}</p>}
          {!available && !removed && <p className="mt-3 text-sm text-dust">The hostel is not showing reviews right now, so nobody can see this.</p>}
          {!removed && <div className="mt-3 flex gap-2">{available && <Button size="sm" variant="secondary" onClick={() => setWriting(true)}>Edit</Button>}<Button size="sm" variant="ghost" loading={remove.pending} onClick={() => void askDelete()}>Delete</Button></div>}
        </div>
      )}
      {form && (
        <form noValidate className="mt-4 max-w-2xl space-y-4" onSubmit={(e) => { e.preventDefault(); void save.run({ rating: rating as ReviewRating, comment }); }}>
          <StarInput value={rating} onChange={setRating} error={save.fieldErrors.rating} />
          <Textarea label="Your review" required rows={5} maxLength={1500} value={comment} onChange={(e) => setComment(e.target.value)} error={save.fieldErrors.comment} hint="What is it like to live here? Good and bad. Don’t name people." />
          <p className="text-xs text-dust">
            Your name and room are not shown, but someone may guess from what you write. It is your choice, it doesn&apos;t affect your stay, and nobody may offer you anything for it.
            {review?.reply && ' If you change it, the hostel’s reply is removed.'} <a href="/review-rules" target="_blank" rel="noopener" className="underline">Review rules</a>
          </p>
          <div className="flex gap-2"><Button type="submit" loading={save.pending}>{review ? 'Save changes' : 'Post review'}</Button>{review && <Button variant="ghost" onClick={() => setWriting(false)}>Cancel</Button>}</div>
        </form>
      )}
    </Card>
  );
}
