import type { AccountClosure } from '@/contract/interfaces';

/** What to tell the owner after closing a resident's account. */
export function closedMessage(r: AccountClosure): string {
  const done = r.alreadyClosed ? 'This account was already closed.' : 'Account closed. Personal data was removed; payment records were kept.';
  if (!r.filesLeft) return done;
  return `${done} ${r.filesLeft} ${r.filesLeft === 1 ? 'file' : 'files'} couldn't be removed from storage yet; this is retried every night.`;
}
