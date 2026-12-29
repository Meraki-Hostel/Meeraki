import { useEffect, useState, type FormEvent } from 'react';
import { Copy, ExternalLink, Eye, QrCode } from 'lucide-react';
import { services } from '@/services';
import type { HostelPage } from '@/types/domain';
import type { HostelPageInput } from '@/services/interfaces';
import { useQuery } from '@/hooks/useQuery';
import { useMutation } from '@/hooks/useMutation';
import { useConfirm } from '@/app/providers/ConfirmProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, buttonClass } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { QueryBoundary, Skeleton } from '@/components/ui/States';
import { HostelPageView } from '@/features/public/HostelPageView';
import { downloadBlob } from '@/lib/export';
import { HostelPhotosCard } from './HostelPhotosCard';
import { HostelDetailsCard } from './HostelDetailsCard';
import { AgreementCard } from './AgreementCard';
import { ReferralCard } from './ReferralCard';
import { ReviewsCard } from './ReviewsCard';

/** Owner: write, preview, publish and share the hostel's public page. */
export function PublicPageTab({ propertyId }: { propertyId: string }) {
  const q = useQuery(() => services.hostelPages.get(propertyId), [propertyId]);
  return (
    <QueryBoundary query={q} skeleton={<Skeleton className="h-72" />}>
      {(page) => (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <PageForm key={page.propertyId} page={page} />
            {page.saved && <HostelDetailsCard page={page} />}
            <HostelPhotosCard propertyId={propertyId} />
            {page.saved && <AgreementCard page={page} />}
            {page.saved && <ReferralCard key={page.referralReward} page={page} />}
            {page.saved && <ReviewsCard propertyId={propertyId} />}
          </div>
          <PublishCard page={page} />
        </div>
      )}
    </QueryBoundary>
  );
}

function PageForm({ page }: { page: HostelPage }) {
  const confirm = useConfirm();
  const [f, setF] = useState<HostelPageInput>({ slug: page.slug, description: page.description });
  const save = useMutation((input: HostelPageInput) => services.hostelPages.save(page.propertyId, input), { success: 'Public page saved.' });
  // The API tidies the link (small letters); show what was stored.
  useEffect(() => { setF((p) => ({ ...p, slug: page.slug })); }, [page.slug]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (page.saved && page.published && f.slug.trim().toLowerCase() !== page.slug) {
      const ok = await confirm({
        title: 'Change the page link?',
        message: 'The old link and any QR codes you have already printed will stop working.',
        confirmLabel: 'Change link', tone: 'danger',
      });
      if (!ok) return;
    }
    void save.run(f);
  };

  return (
    <Card className="p-5">
      <CardHeader title="What visitors read" subtitle="Name, address, phone, amenities, rooms, rent and free beds come from this property. Change them with Edit or in Rooms." />
      <form onSubmit={submit} noValidate className="mt-5 space-y-4">
        <Input label="Page link" required value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} error={save.fieldErrors.slug}
          hint="Small letters, numbers and hyphens. Choose it once: changing it later breaks printed QR codes." />
        <Textarea label="Description" rows={7} maxLength={2000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} error={save.fieldErrors.description}
          hint="Nearby colleges, food, study hours, house rules. Anyone can read this, so leave out residents' names and private numbers." />
        <Button type="submit" loading={save.pending}>{page.saved ? 'Save changes' : 'Save page'}</Button>
      </form>
    </Card>
  );
}

function PublishCard({ page }: { page: HostelPage }) {
  const toast = useToast();
  const [previewing, setPreviewing] = useState(false);
  const publish = useMutation((v: boolean) => services.hostelPages.setPublished(page.propertyId, v), {
    success: (p) => (p.published ? 'Your page is live.' : 'Your page is no longer public.'),
  });
  const qr = useMutation(() => services.hostelPages.qrPng(page.propertyId), { onSuccess: (png) => downloadBlob(`${page.slug}-qr.png`, png) });
  const preview = useQuery(async () => (previewing ? services.hostelPages.preview(page.propertyId) : null), [page.propertyId, previewing]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(page.url!); toast.success('Link copied.'); } catch { toast.error("Couldn't copy the link. Select it and copy it instead."); }
  };

  return (
    <Card className="h-fit p-5">
      <CardHeader title="Publish" action={<Badge tone={page.published ? 'moss' : 'neutral'}>{page.published ? 'Live' : 'Not public'}</Badge>} />
      {!page.saved ? <p className="mt-3 text-sm text-dust">Save the page first, then preview and publish it.</p> : (
        <div className="mt-4 space-y-4">
          <p className="break-all rounded-xl bg-sand/60 px-3 py-2 text-sm text-bark">{page.url}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={<Eye className="size-4" />} onClick={() => setPreviewing(true)}>Preview</Button>
            <Button variant="secondary" size="sm" icon={<Copy className="size-4" />} onClick={() => void copy()}>Copy link</Button>
            <Button variant="secondary" size="sm" icon={<QrCode className="size-4" />} loading={qr.pending} onClick={() => void qr.run()}>Download QR code</Button>
            {page.published && <a href={page.url} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'sm')}><ExternalLink className="size-4" aria-hidden />Open page</a>}
          </div>
          {!page.published && <p className="text-xs text-dust">The link and QR code work only after you publish.</p>}
          {!page.published && page.missing.length > 0 && <p className="rounded-xl bg-amber-wash px-3 py-2 text-sm text-bark">Before you can publish, fill in: {page.missing.join(', ')}.</p>}
          <Button className="w-full" disabled={!page.published && page.missing.length > 0} variant={page.published ? 'secondary' : 'primary'} loading={publish.pending} onClick={() => void publish.run(!page.published)}>
            {page.published ? 'Take page down' : 'Publish page'}
          </Button>
        </div>
      )}
      <Modal open={previewing} onClose={() => setPreviewing(false)} size="xl" title="Preview" description="This is what visitors will see.">
        {preview.data ? <HostelPageView hostel={preview.data} preview /> : preview.error ? <p className="text-sm text-brick">{preview.error}</p> : <Skeleton className="h-72" />}
      </Modal>
    </Card>
  );
}
