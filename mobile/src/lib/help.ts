import type { Role } from '@/contract/domain';

export interface Faq { q: string; a: string }

/**
 * Help & support content, the same questions as the web Help page
 * (staypookie-frontend/src/features/shared/HelpPage.tsx) reworded for the app.
 * Everyone sees `all`, then the questions for their own role.
 */
export const FAQ: Record<Role | 'all', Faq[]> = {
  all: [
    {
      q: 'I can’t sign in',
      a: 'Check the email address and password. If you forgot your password, tap “Forgot password?” on the sign-in screen and we email you a link to choose a new one.',
    },
    {
      q: 'I don’t have an account',
      a: 'Your hostel office creates accounts. Ask them to add you; you will get an invitation link. Tap “I have an invitation” on the sign-in screen and paste it to choose your password.',
    },
    {
      q: 'Where are my notifications?',
      a: 'Tap Me, then Notifications. Payment confirmations, rent reminders and replies to your requests show up there, and as a push notification if you allowed them.',
    },
  ],
  owner: [
    {
      q: 'How do I add or edit a property?',
      a: 'Open Properties and tap Add property, or open a property and tap Edit. Staff, payout accounts, your plan and settings are under Me.',
    },
    {
      q: 'Where can I see rent collection?',
      a: 'The Finance tab shows what is overdue and the payments received, for all your hostels or one at a time.',
    },
  ],
  manager: [
    {
      q: 'How do I record cash rent?',
      a: 'Open Payments, find the student’s due and tap Record payment. Choose the amount and method; a receipt is created automatically.',
    },
    {
      q: 'How do I move a student to another bed?',
      a: 'Open Operations, then Residents, choose the student and tap Move to another bed. The rent stays the same unless you change it there.',
    },
  ],
  student: [
    {
      q: 'How do I pay rent?',
      a: 'Open Rent and tap Pay on the amount due. If online payment isn’t available for your hostel, pay at the hostel office and the manager will record it; your receipt then appears under Payments & receipts.',
    },
    {
      q: 'How do I raise a complaint?',
      a: 'Open Requests and tap New complaint. You can attach photos, and the warden’s replies and status updates appear on the complaint.',
    },
  ],
};

/** Who to contact, shown under the questions. */
export const CONTACT: { title: string; body: string }[] = [
  { title: 'Your hostel office', body: 'Handles accounts, passwords, rooms and payments. Contact them directly.' },
  { title: 'No account yet?', body: 'Ask your hostel office to create one for you.' },
];

export function faqFor(role: Role): Faq[] {
  return [...FAQ.all, ...FAQ[role]];
}
