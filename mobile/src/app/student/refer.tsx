import { Share } from 'react-native';
import { referrals } from '@/api/services';
import { Badge, Body, Button, Card, Empty, ErrorState, Loading, Row, Screen, Section, Strong } from '@/components/ui';
import { useApi } from '@/hooks/api';
import { date, inr } from '@/lib/format';

export default function StudentRefer() {
  const q = useApi(['referrals', 'me'], referrals.mine);
  if (q.loading) return <Loading />;
  if (q.error || !q.data) return <Screen><ErrorState error={q.error} onRetry={q.refetch} /></Screen>;
  const r = q.data;

  return (
    <Screen onRefresh={q.refetch} refreshing={q.refreshing}>
      {!r.link ? <Empty title="No referral offer right now" body={`${r.hostelName} is not giving referral rewards at the moment.`} icon="gift-outline" /> : (
        <Card>
          <Strong>Get {inr(r.reward)} off your rent</Strong>
          <Body muted>For each new friend who moves in through your link and pays their first rent in full.</Body>
          <Body>{r.link}</Body>
          <Button title="Share my link" icon="share-social-outline" onPress={() => { void Share.share({ message: `I live at ${r.hostelName}. Rooms, prices and photos: ${r.link}` }).catch(() => undefined); }} />
          <Body muted>Your friend fills in the form with their own details. If the reward is more than you owe, the rest comes off your next rent. Rewards you have not used end when you move out.</Body>
        </Card>
      )}
      <Section title="Your referrals">
        {r.earned > 0 && <Body>{inr(r.earned)} earned{r.left ? `, ${inr(r.left)} waiting for your next rent` : ''}</Body>}
        {r.friends.length === 0 ? <Body muted>Nobody has asked through your link yet.</Body> : (
          <Card>
            {r.friends.map((f, i) => (
              <Row key={i} title={`Asked on ${date(f.askedOn)}`} right={<Badge label={f.status} />}
                subtitle={f.rewardGiven ? `${inr(f.reward)} earned` : f.status === 'moved_in' ? `${inr(f.reward)} once their first rent is paid` : `${inr(f.reward)} if they move in`} />
            ))}
          </Card>
        )}
        <Body muted>Names are not shown, to protect your friends’ privacy.</Body>
      </Section>
    </Screen>
  );
}
