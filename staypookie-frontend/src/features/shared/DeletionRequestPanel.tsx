import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '@/app/providers/SessionProvider';
import { useConfirm } from '@/app/providers/ConfirmProvider';
import { useMutation } from '@/hooks/useMutation';
import { services, type DeletionRequest } from '@/services';
import { Button } from '@/components/ui/Button';
import { formatDate } from '@/lib/format';

/**
 * "Request deletion" on the privacy page. Signed-out visitors are asked to sign
 * in (or contact the hostel); owners close their organization with the team.
 */
export function DeletionRequestPanel() {
  const { user } = useSession();
  const confirm = useConfirm();
  const [sent, setSent] = useState<DeletionRequest | null>(null);
  const send = useMutation(services.auth.requestAccountDeletion, { onSuccess: setSent });

  const box = 'mt-3 rounded-xl border border-line bg-ivory p-4';

  if (!user) {
    return (
      <div className={box}>
        <Link to="/login" className="font-medium text-clay-600 underline">Sign in</Link> to send a deletion request from your
        account, or contact your hostel office if you can&apos;t sign in.
      </div>
    );
  }
  if (user.role === 'owner') {
    return (
      <div className={box}>
        You are signed in as the owner. To close your organization&apos;s account and remove its data, contact the StayPookie
        team. Residents and staff can send their own request here.
      </div>
    );
  }
  if (sent) {
    return (
      <div className={box} role="status">
        <p className="!mt-0 font-semibold text-espresso">Request sent</p>
        <p>
          {sent.alreadyRequested
            ? `You already sent a request on ${formatDate(sent.requestedAt)}. Your hostel has it and will reply.`
            : 'Your hostel has been told and will contact you within 30 days. Nothing is deleted until then, and you can keep using your account.'}
        </p>
      </div>
    );
  }

  const ask = async () => {
    const ok = await confirm({
      title: 'Request deletion?',
      message: 'Your hostel will be told that you want your account and data deleted. They will contact you before anything is removed, and they keep rent receipts they need for their accounts.',
      confirmLabel: 'Send request',
      tone: 'danger',
    });
    if (ok) void send.run();
  };

  return (
    <div className={box}>
      <p className="!mt-0">Signed in as {user.name}. Send the request from here:</p>
      <Button variant="danger" className="mt-3" loading={send.pending} onClick={() => void ask()}>Request deletion</Button>
    </div>
  );
}
