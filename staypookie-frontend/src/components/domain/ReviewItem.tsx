import type { ReactNode } from 'react';
import type { HostelReview } from '@/types/domain';
import { Stars } from '@/components/ui/Stars';
import { formatPeriod } from '@/lib/format';

/** One review, the same for visitors and for the owner. `children` holds what the viewer can do with it. */
export function ReviewItem({ review: r, children }: { review: HostelReview; children?: ReactNode }) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Stars value={r.rating} />
        <span className="text-xs text-dust">Confirmed resident ({r.stay === 'current' ? 'lives here' : 'lived here'}) · {formatPeriod(r.month)}</span>
      </div>
      <p className="mt-2 whitespace-pre-line break-words text-[15px]">{r.comment}</p>
      {r.reply && (
        <div className="mt-3 rounded-xl bg-sand/60 px-3 py-2 text-sm">
          <p className="font-medium">Reply from the hostel{r.replyMonth && <span className="font-normal text-dust"> · {formatPeriod(r.replyMonth)}</span>}</p>
          <p className="mt-1 whitespace-pre-line break-words">{r.reply}</p>
        </div>
      )}
      {children}
    </li>
  );
}
