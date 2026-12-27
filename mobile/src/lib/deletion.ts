import type { Role } from '@/contract/domain';
import type { DeletionRequest } from '@/contract/interfaces';
import { date } from '@/lib/format';

/**
 * What the "Delete my account" screen tells each role. Same facts as the web
 * privacy page (`/privacy#deletion`): the hostel is told, replies within 30 days,
 * and nothing is deleted before then.
 */
export const DELETION_INFO: Record<Exclude<Role, 'owner'>, { intro: string; confirm: string; deleted: string; kept: string }> = {
  student: {
    intro: 'You can ask for your account and data to be deleted. Your hostel is told straight away and replies within 30 days. Nothing is deleted before then, and you can keep using the app.',
    confirm: 'Your hostel will be told that you want your account and data deleted. They will contact you before anything is removed, and they keep the rent receipts they need for their accounts.',
    deleted: 'Your sign-in, your profile and resident details, uploaded documents, your requests (complaints, leave, visitors, feedback, emergency alerts), your notifications and this phone’s notification token.',
    kept: 'Rent charges, payments, receipts and refunds the hostel needs for its accounts and the law, and its log of staff actions. A public review stays without any link to you, unless you delete it first.',
  },
  manager: {
    intro: 'You can ask for your account to be deleted. The hostel owner is told straight away and replies within 30 days. Nothing is deleted before then.',
    confirm: 'The hostel owner will be told that you want your account deleted. They will contact you before anything changes.',
    deleted: 'Your sign-in, which the owner turns off when they deactivate your staff record. Ask the owner what else they can remove.',
    kept: 'The payments and records you entered, and the hostel’s log of staff actions.',
  },
};

/** The subtitle of the "Delete my account" row on the Me screen: who acts on it for this role. */
export const DELETION_ROW_SUBTITLE: Record<Role, string> = {
  student: 'Ask your hostel to delete your account and data',
  manager: 'Ask the hostel owner to delete your account',
  owner: 'Contact the StayPookie team to close your organization',
};

export type DeletionView =
  | { kind: 'owner'; message: string }
  | { kind: 'ask' }
  | { kind: 'sent'; title: string; message: string };

/** What the screen shows: the owner's note, the request button, or the outcome of a request. */
export function deletionView(role: Role, result?: DeletionRequest | null): DeletionView {
  if (role === 'owner') {
    return { kind: 'owner', message: 'You are signed in as the owner. To close your organization’s account and remove its data, contact the StayPookie team. Residents and staff can send their own request from the app.' };
  }
  if (!result) return { kind: 'ask' };
  return result.alreadyRequested
    ? { kind: 'sent', title: 'Request already sent', message: `You already asked on ${date(result.requestedAt)}. Your ${role === 'manager' ? 'hostel owner' : 'hostel'} has it and will reply.` }
    : { kind: 'sent', title: 'Request sent', message: `Your ${role === 'manager' ? 'hostel owner' : 'hostel'} has been told and will contact you within 30 days. Nothing is deleted until then, and you can keep using your account.` };
}
