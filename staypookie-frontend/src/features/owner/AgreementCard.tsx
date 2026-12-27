import { services } from '@/services';
import type { HostelPage } from '@/types/domain';
import { useMutation } from '@/hooks/useMutation';
import { useConfirm } from '@/app/providers/ConfirmProvider';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FilePicker } from '@/components/ui/Field';
import { downloadBlob } from '@/lib/export';

/** Owner: the blank agreement parents can read before they visit. */
export function AgreementCard({ page }: { page: HostelPage }) {
  const confirm = useConfirm();
  const add = useMutation((f: File) => services.hostelPages.addAgreement(page.propertyId, f), { success: 'Sample agreement saved.' });
  const remove = useMutation(() => services.hostelPages.removeAgreement(page.propertyId), { success: 'Sample agreement removed.' });
  const open = useMutation(() => services.hostelPages.agreementPdf(page.propertyId), { onSuccess: (pdf) => downloadBlob('sample-agreement.pdf', pdf) });
  return (
    <Card className="p-5">
      <CardHeader title="Sample agreement" subtitle="Optional. A blank copy only: never upload one a resident has signed, because anyone can open it." />
      <div className="mt-4 space-y-3">
        {page.hasAgreement && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="mr-auto font-medium">A PDF is on the page.</span>
            <Button size="sm" variant="secondary" loading={open.pending} onClick={() => void open.run()}>Download</Button>
            <Button size="sm" variant="ghost" loading={remove.pending} onClick={async () => { if (await confirm({ title: 'Remove the sample agreement?', message: 'Visitors will no longer be able to read it.', confirmLabel: 'Remove', tone: 'danger' })) void remove.run(); }}>Remove</Button>
          </div>
        )}
        <FilePicker label={add.pending ? 'Saving…' : page.hasAgreement ? 'Replace the PDF' : 'Add a PDF'} accept="application/pdf" disabled={add.pending} error={add.fieldErrors.agreement} hint="Up to 5 MB"
          onPick={(f) => { if (f[0]) void add.run(f[0]); }} />
      </div>
    </Card>
  );
}
