import { useState } from 'react';
import { ArrowLeft, ArrowRight, Star, Trash2 } from 'lucide-react';
import { services } from '@/services';
import { errorMessage, isServiceError } from '@/services/errors';
import type { HostelPhoto } from '@/types/domain';
import { useQuery } from '@/hooks/useQuery';
import { useMutation } from '@/hooks/useMutation';
import { useConfirm } from '@/app/providers/ConfirmProvider';
import { useToast } from '@/app/providers/ToastProvider';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { FilePicker, Input } from '@/components/ui/Field';
import { QueryBoundary, Skeleton } from '@/components/ui/States';

const MAX = 20;

/** Owner: add, caption, order and delete the photos on the public page. */
export function HostelPhotosCard({ propertyId }: { propertyId: string }) {
  const q = useQuery(() => services.hostelPages.photos(propertyId), [propertyId]);
  const toast = useToast();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState('');

  // One at a time: a slow phone connection gets every photo through, and one bad file doesn't stop the rest.
  const add = async (files: File[]) => {
    setError('');
    let done = 0;
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      setProgress(`Adding photo ${i + 1} of ${files.length}…`);
      try { await services.hostelPages.addPhoto(propertyId, file); done++; } catch (e) {
        failed.push(`${file.name}: ${(isServiceError(e) && e.fieldErrors?.photo) || errorMessage(e)}`);
      }
    }
    setProgress(null);
    if (done) toast.success(done === 1 ? 'Photo added.' : `${done} photos added.`);
    if (failed.length) setError(failed.join(' '));
  };

  return (
    <Card className="p-5">
      <CardHeader title="Photos" subtitle="Real, recent photos of rooms, bathrooms, food, study area and the entrance. Ask before you photograph people." />
      <div className="mt-4 space-y-4">
        <QueryBoundary query={q} skeleton={<Skeleton className="h-40" />}>
          {(photos) => (
            <>
              {photos.length > 0 && <ul className="grid gap-4 sm:grid-cols-2">{photos.map((p, i) => <PhotoItem key={p.id} propertyId={propertyId} photo={p} index={i} ids={photos.map((x) => x.id)} />)}</ul>}
              {photos.length < MAX
                ? <FilePicker label={progress ?? 'Add photos'} accept="image/jpeg,image/png,image/webp" multiple disabled={progress !== null} onPick={(f) => void add(f)} error={error} hint={`JPG, PNG or WebP, up to 10 MB each. ${photos.length} of ${MAX} used. Location data is removed.`} />
                : <p className="text-sm text-dust">You have added {MAX} photos, the most a page can show. Delete one to add another.</p>}
            </>
          )}
        </QueryBoundary>
      </div>
    </Card>
  );
}

function PhotoItem({ propertyId, photo, index, ids }: { propertyId: string; photo: HostelPhoto; index: number; ids: string[] }) {
  const confirm = useConfirm();
  const [caption, setCaption] = useState(photo.caption);
  const save = useMutation((c: string) => services.hostelPages.setPhotoCaption(propertyId, photo.id, c), { success: 'Caption saved.' });
  const order = useMutation((next: string[]) => services.hostelPages.orderPhotos(propertyId, next));
  const remove = useMutation(() => services.hostelPages.removePhoto(propertyId, photo.id), { success: 'Photo deleted.' });
  const moveTo = (to: number) => {
    const next = ids.filter((id) => id !== photo.id);
    next.splice(to, 0, photo.id);
    void order.run(next);
  };
  const name = photo.caption || `photo ${index + 1}`;

  return (
    <li className="rounded-2xl border border-line bg-white/60 p-3">
      <div className="relative">
        <img src={photo.url} alt={name} className="aspect-[4/3] w-full rounded-xl bg-sand object-cover" />
        {index === 0 && <span className="absolute left-2 top-2"><Badge tone="clay" dot={false}>Cover</Badge></span>}
      </div>
      <div className="mt-3 flex items-end gap-2">
        <Input className="flex-1" label="Caption" maxLength={120} value={caption} onChange={(e) => setCaption(e.target.value)} error={save.fieldErrors.caption} placeholder="e.g. Double room, first floor" />
        {caption.trim() !== photo.caption && <Button size="sm" variant="secondary" className="mb-1" loading={save.pending} onClick={() => void save.run(caption)}>Save</Button>}
      </div>
      <div className="mt-2 flex items-center gap-1">
        <IconButton size="sm" label={`Move ${name} earlier`} disabled={index === 0 || order.pending} onClick={() => moveTo(index - 1)}><ArrowLeft className="size-4" /></IconButton>
        <IconButton size="sm" label={`Move ${name} later`} disabled={index === ids.length - 1 || order.pending} onClick={() => moveTo(index + 1)}><ArrowRight className="size-4" /></IconButton>
        {index > 0 && <Button size="sm" variant="ghost" icon={<Star className="size-4" />} disabled={order.pending} onClick={() => moveTo(0)}>Make cover</Button>}
        <IconButton size="sm" label={`Delete ${name}`} className="ml-auto" disabled={remove.pending}
          onClick={async () => { if (await confirm({ title: 'Delete this photo?', message: 'It is removed from the public page and from storage.', confirmLabel: 'Delete photo', tone: 'danger' })) void remove.run(); }}><Trash2 className="size-4" /></IconButton>
      </div>
    </li>
  );
}
