import { useState } from 'react';
import { services } from '@/services';
import type { HostelReviews as Reviews, ReportReason } from '@/types/domain';
import { useMutation } from '@/hooks/useMutation';
import { ReviewItem } from '@/components/domain/ReviewItem';
import { Button } from '@/components/ui/Button';
import { RadioGroup, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Stars } from '@/components/ui/Stars';

const FIRST = 5;
const REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'abusive', label: 'Abusive or threatening' },
  { value: 'false_claim', label: 'Says something false' },
  { value: 'private_details', label: 'Names a person or shares private details' },
  { value: 'other', label: 'Something else' },
];

/** Reviews from confirmed residents, with who stands behind them and how they are checked. */
export function HostelReviews({ hostelName, reviews, preview }: { hostelName: string; reviews: Reviews; preview: boolean }) {
  const [all, setAll] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const shown = all ? reviews.items : reviews.items.slice(0, FIRST);
  return (
    <>
      {reviews.count === 0 ? <p className="text-sm text-dust">No reviews yet.</p> : (
        <>
          {reviews.average !== undefined
            ? <p className="mb-4 flex flex-wrap items-center gap-2"><span className="text-2xl font-semibold tabular-nums">{reviews.average.toFixed(1)}</span><Stars value={reviews.average} size="md" /><span className="text-sm text-dust">from {reviews.count} reviews</span></p>
            : <p className="mb-4 text-sm text-dust">{reviews.count} {reviews.count === 1 ? 'review' : 'reviews'} so far. An average is shown once there are {reviews.minForAverage}.</p>}
          <ul className="divide-y divide-line">
            {shown.map((r) => (
              <ReviewItem key={r.id} review={r}>
                {!preview && <button type="button" onClick={() => setReporting(r.id)} className="mt-2 text-xs text-dust underline hover:text-bark">Report this review</button>}
              </ReviewItem>
            ))}
          </ul>
          {reviews.count > shown.length && <Button variant="secondary" className="mt-4" onClick={() => setAll(true)}>Show all {reviews.count} reviews</Button>}
        </>
      )}
      <p className="mt-5 border-t border-line pt-4 text-xs text-dust">
        Only people who live or have lived at {hostelName} can write here, once each, and nobody is paid for a review. The hostel can reply, but it can&apos;t change or remove a review.
        {' '}{hostelName} is a StayPookie customer. <a href="/review-rules" className="underline">How reviews work</a>
      </p>
      {reporting && <ReportModal id={reporting} onClose={() => setReporting(null)} />}
    </>
  );
}

function ReportModal({ id, onClose }: { id: string; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [missing, setMissing] = useState(false);
  const send = useMutation(services.reviews.report, { success: 'Report sent. The StayPookie team will check it.', onSuccess: onClose });
  const submit = () => { if (reason) void send.run(id, { reason, details }); else setMissing(true); };
  return (
    <Modal open onClose={onClose} size="sm" title="Report this review" description="The StayPookie team checks it against the review rules. The hostel does not decide."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={send.pending} onClick={submit}>Send report</Button></>}>
      <div className="space-y-4">
        <RadioGroup<ReportReason | ''> label="What is wrong with it?" name="reason" value={reason} onChange={(v) => { setReason(v); setMissing(false); }} options={REASONS} error={missing ? 'Choose a reason' : send.fieldErrors.reason} />
        <Textarea label="Details (optional)" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} error={send.fieldErrors.details} hint="For a false claim, say what is not true and how we can check it." />
      </div>
    </Modal>
  );
}
