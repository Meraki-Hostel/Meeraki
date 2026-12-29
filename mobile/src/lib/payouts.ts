import type { PayoutAccount, PayoutKycStatus } from '@/contract/domain';
import type { PayoutAccountInput } from '@/contract/interfaces';
import type { Tone } from '@/components/theme';

export const PAYOUT_STATUS: Record<PayoutKycStatus, { label: string; tone: Tone }> = {
  active: { label: 'Verified', tone: 'good' },
  submitted: { label: 'Verifying', tone: 'warn' },
  under_review: { label: 'Verifying', tone: 'warn' },
  needs_clarification: { label: 'Needs a correction', tone: 'warn' },
  draft: { label: 'Not finished', tone: 'neutral' },
  rejected: { label: 'Rejected', tone: 'bad' },
  suspended: { label: 'Paused', tone: 'bad' },
};
/** Accounts the owner can correct and send again. */
export const isFixable = (s: PayoutKycStatus) => s === 'draft' || s === 'needs_clarification' || s === 'rejected';
export const isVerifying = (s: PayoutKycStatus) => s === 'submitted' || s === 'under_review';

/** The form's starting values. The API never returns the PAN, address or account number, so those are always typed again. */
export function payoutForm(a?: PayoutAccount): PayoutAccountInput {
  return {
    label: a?.label ?? '', businessType: a?.businessType ?? 'individual', legalName: a?.legalName ?? '', contactName: a?.contactName ?? '',
    email: a?.email ?? '', phone: a?.phone ?? '', pan: '', gstin: '',
    address: { street: '', city: '', state: '', pincode: '' },
    bank: { holderName: a?.bankHolderName ?? '', accountNumber: '', ifsc: a?.ifsc ?? '' }, acceptTerms: false,
  };
}
