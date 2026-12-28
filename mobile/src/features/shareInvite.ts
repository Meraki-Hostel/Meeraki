import { Alert, Share } from 'react-native';
import type { InviteDelivery } from '@/contract/mobile';

/** After adding a person: say the invitation was emailed, or hand over the link to send by hand. */
export function shareInvite(name: string, invite: InviteDelivery | undefined, done: () => void): void {
  if (!invite) { done(); return; }
  if (invite.emailSent) {
    Alert.alert('Invitation sent', `${name} will get an email with a link to choose a password.`, [{ text: 'OK', onPress: done }], { onDismiss: done });
    return;
  }
  Alert.alert('Send the invitation link', `No email was sent. Share the link with ${name} so they can choose a password and sign in. It works for 7 days.`, [
    { text: 'Not now', style: 'cancel', onPress: done },
    { text: 'Share link', onPress: () => { void Share.share({ message: `Your StayPookie sign-in link: ${invite.inviteLink}` }).catch(() => undefined).finally(done); } },
  ], { onDismiss: done });
}
