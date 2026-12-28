import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { payouts } from '@/api/services';
import { Select } from '@/components/Select';
import { Body, Button, Columns, ErrorState, Field, Loading, Notice, Screen, Section, Toggle } from '@/components/ui';
import type { PayoutAccount, PayoutBusinessType } from '@/contract/domain';
import type { PayoutAccountInput } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { isPersonal, validatePayout } from '@/lib/forms';
import { BUSINESS_TYPES } from '@/lib/labels';
import { isFixable, payoutForm } from '@/lib/payouts';

/** Add a payout account, or correct one that was sent back (`?id=`). */
export default function PayoutForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const list = useApi(['payouts'], payouts.list, { enabled: !!id });
  if (!id) return <Fields />;
  if (list.loading) return <Loading />;
  if (list.error) return <Screen><ErrorState error={list.error} onRetry={list.refetch} /></Screen>;
  const account = list.data?.find((a) => a.id === id);
  if (!account || !isFixable(account.kycStatus)) return <Screen><Body>This account can&apos;t be changed right now.</Body></Screen>;
  return <Fields account={account} />;
}

function Fields({ account }: { account?: PayoutAccount }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [f, setF] = useState(() => payoutForm(account));
  const [again, setAgain] = useState('');
  const save = useAction((input: PayoutAccountInput) => (account ? payouts.resubmit(account.id, input) : payouts.create(input)));
  const e = save.fieldErrors;
  const personal = isPersonal(f.businessType);
  const set = <K extends keyof PayoutAccountInput>(k: K) => (v: PayoutAccountInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const address = (k: keyof PayoutAccountInput['address']) => (v: string) => setF((x) => ({ ...x, address: { ...x.address, [k]: v } }));
  const bank = (k: keyof PayoutAccountInput['bank']) => (v: string) => setF((x) => ({ ...x, bank: { ...x.bank, [k]: v } }));

  async function submit() {
    // The GSTIN field is hidden for an individual, so never send one left over from another type.
    const input = f.businessType === 'individual' ? { ...f, gstin: '' } : f;
    const errors = validatePayout(input, again);
    if (Object.keys(errors).length) { save.setFieldErrors(errors); return; }
    if (await save.run(input)) { router.back(); return; }
    // When the provider refuses, the API keeps an unfinished account. Reload the list so it is there to finish.
    void qc.invalidateQueries({ queryKey: ['payouts'] });
  }

  return (
    <Screen>
      <Body muted>The payment provider verifies this account, usually in 1–2 working days. Your full account number and PAN go straight to the provider and are not kept by StayPookie.</Body>
      <Section title="Who receives the rent">
        <Field label="Name for this account" value={f.label} onChangeText={set('label')} error={e.label} hint='For example "HDFC – Koramangala"' maxLength={60} />
        <Select<PayoutBusinessType> label="Type" value={f.businessType} onChange={set('businessType')} options={BUSINESS_TYPES} error={e.businessType} />
        <Field label={personal ? 'Your full name (as on PAN)' : 'Registered business name'} value={f.legalName} onChangeText={set('legalName')} error={e.legalName} />
        <Field label="Contact person" value={f.contactName} onChangeText={set('contactName')} error={e.contactName} />
        <Field label="Email" value={f.email} onChangeText={set('email')} error={e.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        <Field label="Mobile number" value={f.phone} onChangeText={set('phone')} error={e.phone} keyboardType="phone-pad" />
        <Field label={personal ? 'Your PAN' : 'Business PAN'} value={f.pan} onChangeText={(v) => set('pan')(v.toUpperCase())} error={e.pan} autoCapitalize="characters" autoComplete="off" autoCorrect={false} maxLength={10} />
        {f.businessType !== 'individual' && (
          <Field label="GSTIN" value={f.gstin} onChangeText={(v) => set('gstin')(v.toUpperCase())} error={e.gstin} hint={personal ? 'Optional' : undefined} autoCapitalize="characters" autoCorrect={false} maxLength={15} />
        )}
      </Section>
      <Section title="Address">
        <Field label="Street address" value={f.address.street} onChangeText={address('street')} error={e['address.street']} multiline />
        <Columns>
          <Field label="City" value={f.address.city} onChangeText={address('city')} error={e['address.city']} />
          <Field label="State" value={f.address.state} onChangeText={address('state')} error={e['address.state']} />
        </Columns>
        <Field label="Pincode" value={f.address.pincode} onChangeText={address('pincode')} error={e['address.pincode']} keyboardType="number-pad" maxLength={6} />
      </Section>
      <Section title="Bank account">
        <Field label="Account holder name" value={f.bank.holderName} onChangeText={bank('holderName')} error={e['bank.holderName']} hint="Exactly as it appears on the bank account" />
        <Field label="Account number" value={f.bank.accountNumber} onChangeText={(v) => bank('accountNumber')(v.replace(/\D/g, ''))} error={e['bank.accountNumber']} keyboardType="number-pad" autoComplete="off" />
        <Field label="Account number again" value={again} onChangeText={(v) => setAgain(v.replace(/\D/g, ''))} error={e.confirmAccountNumber} keyboardType="number-pad" autoComplete="off" />
        <Field label="IFSC" value={f.bank.ifsc} onChangeText={(v) => bank('ifsc')(v.toUpperCase())} error={e['bank.ifsc']} autoCapitalize="characters" autoCorrect={false} maxLength={11} />
      </Section>
      <Toggle label="I agree to the payment provider's terms for receiving rent into this account" value={f.acceptTerms} onChange={set('acceptTerms')} error={e.acceptTerms}
        hint="Razorpay verifies your identity and bank account before any money is paid out." />
      <Notice error={save.error} />
      {Object.keys(e).length > 0 && <Notice message="Check the fields marked in red." />}
      <Button title="Send for verification" onPress={() => { void submit(); }} loading={save.busy} />
    </Screen>
  );
}
