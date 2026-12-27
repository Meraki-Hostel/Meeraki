import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { services } from '@/services';
import { useQuery } from '@/hooks/useQuery';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { EmptyState, ErrorState, PageSkeleton } from '@/components/ui/States';
import { HostelPageView } from './HostelPageView';

/** /hostel/:slug, open to everyone. */
export function PublicHostelPage() {
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const q = useQuery(() => services.hostelPages.publicHostel(slug), [slug]);
  const hostel = q.data;

  useEffect(() => {
    if (hostel) document.title = `${hostel.name}, ${hostel.locality}, ${hostel.city}`;
    else if (hostel === null) document.title = 'Hostel page not found';
  }, [hostel]);

  return (
    <div className="min-h-dvh bg-ivory">
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        {q.error ? <ErrorState message={q.error} onRetry={q.reload} />
          : hostel === undefined ? <PageSkeleton />
          : hostel === null ? <EmptyState title="Hostel page not found" message="This link is wrong, or the hostel has taken its page down. Ask the hostel for its current link." />
          : <HostelPageView hostel={hostel} source={params.get('src') === 'qr' ? 'qr' : 'page'} referral={params.get('ref') ?? undefined} />}
      </main>
      <footer className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 pb-10 text-xs text-dust sm:px-6">
        <span className="inline-flex items-center gap-2">Hostel page by <BrandLogo compact /> StayPookie</span>
        <span className="flex gap-4"><a href="/privacy" className="hover:underline">Privacy</a><a href="/terms" className="hover:underline">Terms</a></span>
      </footer>
    </div>
  );
}
