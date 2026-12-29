import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert } from 'react-native';
import { reviews } from '@/api/services';
import { StarPicker } from '@/components/StarPicker';
import { Body, Button, Card, Field, Notice, Section, Strong } from '@/components/ui';
import type { MyReview, ReviewRating } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';
import { date } from '@/lib/format';

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');

/** The resident's public review. Separate from private feedback, and shown only when the hostel has reviews on. */
export function PublicReview() {
  const q = useApi(['reviews', 'me'], reviews.mine);
  if (!q.data || (!q.data.available && !q.data.review)) return null;
  return <Mine key={q.data.review?.createdAt ?? 'new'} mine={q.data} />;
}

function Mine({ mine: { available, hostelName, review } }: { mine: MyReview }) {
  const save = useAction(reviews.save);
  const remove = useAction(reviews.remove);
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState<ReviewRating | 0>(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? '');
  const removed = review?.removedWhy !== undefined;
  const form = available && !removed && (writing || !review);

  async function send() {
    if (!rating) { save.setFieldErrors({ rating: 'Pick a rating' }); return; }
    if (await save.run({ rating, comment: comment.trim() })) setWriting(false);
  }
  const askDelete = () => Alert.alert('Delete your review?', 'It leaves the public page at once, with any reply from the hostel.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { void remove.run(); } },
  ]);

  return (
    <Section title="Public review">
      <Body muted>Anyone can read this on {hostelName}’s public page. It is separate from the feedback above, which stays private.</Body>
      <Notice error={save.error ?? remove.error} />
      {review && !form && (
        <Card>
          <Strong>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</Strong>
          <Body>{review.comment}</Body>
          <Body muted>{date(review.createdAt)}</Body>
          {!!review.reply && <Body>The hostel replied: {review.reply}</Body>}
          {removed && <Notice tone="warn" message={`StayPookie removed this review after a report: ${review.removedWhy}`} />}
          {!available && !removed && <Body muted>The hostel is not showing reviews right now, so nobody can see this.</Body>}
          {available && !removed && <Button title="Edit" variant="secondary" onPress={() => setWriting(true)} />}
          {!removed && <Button title="Delete" variant="ghost" onPress={askDelete} loading={remove.busy} />}
        </Card>
      )}
      {form && (
        <>
          <StarPicker value={rating} onChange={setRating} error={save.fieldErrors.rating} />
          <Field label="Your review" value={comment} onChangeText={setComment} error={save.fieldErrors.comment} multiline maxLength={1500} placeholder="What is it like to live here? Good and bad." />
          <Body muted>
            Your name and room are not shown, but someone may guess from what you write. Don’t name people. It is your choice, it doesn’t affect your stay, and nobody may offer you anything for it.
            {review?.reply ? ' If you change it, the hostel’s reply is removed.' : ''}
          </Body>
          {!!WEB_URL && <Button title="Review rules" variant="ghost" onPress={() => { void WebBrowser.openBrowserAsync(`${WEB_URL}/review-rules`); }} />}
          <Button title={review ? 'Save changes' : 'Post review'} onPress={() => { void send(); }} loading={save.busy} />
          {!!review && <Button title="Cancel" variant="ghost" onPress={() => setWriting(false)} />}
        </>
      )}
    </Section>
  );
}
