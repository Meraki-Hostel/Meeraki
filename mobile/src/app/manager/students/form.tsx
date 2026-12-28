import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { rooms, students } from '@/api/services';
import { DateField } from '@/components/DateField';
import { Select } from '@/components/Select';
import { Bar, Body, Button, Card, Chips, Columns, ErrorState, Field, Loading, Notice, Row, Screen, Section, Strong, Toggle } from '@/components/ui';
import { space } from '@/components/theme';
import type { Gender } from '@/contract/domain';
import type { StudentInput, StudentListItem } from '@/contract/interfaces';
import { shareInvite } from '@/features/shareInvite';
import { useAction, useApi } from '@/hooks/api';
import { freeBeds } from '@/lib/beds';
import {
  STUDENT_STEPS, newStudent, stepErrors, stepWithError, studentForm, toStudentInput, toStudentPatch, validateStudent, validateStudentEdit,
  type Errors, type StudentForm,
} from '@/lib/forms';
import { date, inr, todayISO } from '@/lib/format';
import { BLOOD_GROUPS, GENDERS, GUARDIAN_RELATIONS, asOptions } from '@/lib/labels';

/** Admit a resident in four steps, or edit one (`?id=`). `?bedId=` starts with that bed chosen. */
export default function ResidentForm() {
  const { id, bedId } = useLocalSearchParams<{ id?: string; bedId?: string }>();
  const d = useApi(['students', id], () => students.get(id!), { enabled: !!id });
  const code = useApi(['students', 'next-code'], students.nextStudentCode, { enabled: !id });
  if (d.loading || code.loading) return <Loading />;
  if (id) {
    if (d.error || !d.data) return <Screen><ErrorState error={d.error} onRetry={d.refetch} /></Screen>;
    return <Edit person={d.data.student} />;
  }
  // The suggested ID is a convenience: without it the manager types one.
  return <Admit code={code.data ?? ''} bedId={bedId ?? ''} />;
}

type Set = <K extends keyof StudentForm>(k: K) => (v: StudentForm[K]) => void;
type Part = { f: StudentForm; set: Set; e: Errors };

function Personal({ f, set, e }: Part) {
  return (
    <>
      <Field label="Full name" value={f.name} onChangeText={set('name')} error={e.name} />
      <Field label="Resident ID" value={f.studentCode} onChangeText={(v) => set('studentCode')(v.toUpperCase())} error={e.studentCode} hint="Must be unique" autoCapitalize="characters" autoCorrect={false} />
      <Field label="Mobile number" value={f.phone} onChangeText={set('phone')} error={e.phone} keyboardType="phone-pad" />
      <Field label="Email" value={f.email} onChangeText={set('email')} error={e.email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Chips<Gender> label="Gender" value={f.gender} onChange={set('gender')} options={GENDERS} />
      <DateField label="Date of birth" value={f.dob} onChange={set('dob')} error={e.dob} shortcuts={[]} />
      <Field label="College" value={f.college} onChangeText={set('college')} error={e.college} />
      <Field label="Course" value={f.course} onChangeText={set('course')} error={e.course} placeholder="e.g. B.Com" />
      <Columns>
        <Select<string> label="Year" value={f.year} onChange={set('year')} error={e.year} options={['1', '2', '3', '4', '5', '6'].map((y) => ({ value: y, label: `Year ${y}` }))} />
        <Select<string> label="Blood group" value={f.bloodGroup} onChange={set('bloodGroup')} error={e.bloodGroup} options={asOptions(BLOOD_GROUPS)} />
      </Columns>
    </>
  );
}

function Guardian({ f, set, e }: Part) {
  return (
    <>
      <Field label="Guardian's name" value={f.guardianName} onChangeText={set('guardianName')} error={e.guardianName} />
      <Select<string> label="Relation" value={f.guardianRelation} onChange={set('guardianRelation')} error={e.guardianRelation} options={asOptions([...new Set([...GUARDIAN_RELATIONS, f.guardianRelation].filter(Boolean))])} />
      <Field label="Guardian's phone" value={f.guardianPhone} onChangeText={set('guardianPhone')} error={e.guardianPhone} keyboardType="phone-pad" />
      {!!f.guardianName.trim() && f.emergencyPhone !== f.guardianPhone && (
        <Button title="Use the guardian as emergency contact" variant="ghost" onPress={() => { set('emergencyName')(f.guardianName); set('emergencyPhone')(f.guardianPhone); }} />
      )}
      <Field label="Emergency contact" value={f.emergencyName} onChangeText={set('emergencyName')} error={e.emergencyName} />
      <Field label="Emergency phone" value={f.emergencyPhone} onChangeText={set('emergencyPhone')} error={e.emergencyPhone} keyboardType="phone-pad" />
      <Field label="Home address" value={f.address} onChangeText={set('address')} error={e.address} multiline />
    </>
  );
}

function Admit({ code, bedId }: { code: string; bedId: string }) {
  const router = useRouter();
  const list = useApi(['rooms'], () => rooms.list());
  const beds = freeBeds(list.data ?? []);
  const [f, setF] = useState<StudentForm>(() => ({ ...newStudent(todayISO()), studentCode: code, bedId }));
  const [step, setStep] = useState(0);
  const [invite, setInvite] = useState(true);
  const create = useAction((input: StudentInput) => students.create(input));
  const e = create.fieldErrors;
  const bed = beds.find((b) => b.value === f.bedId);
  // Until a rent is typed, it is the chosen room's.
  const filled: StudentForm = { ...f, monthlyRent: f.monthlyRent || (bed ? String(bed.rent) : ''), bedId: bed ? f.bedId : '' };
  const set: Set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const last = STUDENT_STEPS.length - 1;

  function next() {
    const errors = stepErrors(step, validateStudent(filled));
    create.setFieldErrors(errors);
    if (!Object.keys(errors).length) setStep(step + 1);
  }
  async function submit() {
    const errors = validateStudent(filled);
    if (Object.keys(errors).length) { create.setFieldErrors(errors); setStep(stepWithError(errors)); return; }
    const out = await create.runFor(toStudentInput(filled, invite));
    if (!out.ok) return;
    const { id, name } = out.value;
    shareInvite(name, out.value.invite, () => router.replace(`/manager/students/${id}`));
  }

  const part = { f: filled, set, e };
  // Something the API refused on an earlier step: point at it from the last one.
  const refused = step === last && Object.keys(e).length > 0 ? stepWithError(e) : null;

  return (
    <Screen>
      <Strong>{`Step ${step + 1} of ${STUDENT_STEPS.length}: ${STUDENT_STEPS[step]}`}</Strong>
      <View style={{ marginTop: space.sm, marginBottom: space.lg }}><Bar pct={((step + 1) / STUDENT_STEPS.length) * 100} label={`Step ${step + 1} of ${STUDENT_STEPS.length}`} /></View>
      {step === 0 && <Personal {...part} />}
      {step === 1 && <Guardian {...part} />}
      {step === 2 && (
        <>
          {list.error ? <ErrorState error={list.error} onRetry={list.refetch} /> : (
            <Select<string> label="Bed" value={filled.bedId} error={e.bedId} options={[{ value: '', label: 'No bed yet' }, ...beds]}
              onChange={(v) => setF((x) => ({ ...x, bedId: v, monthlyRent: String(beds.find((b) => b.value === v)?.rent ?? x.monthlyRent) }))}
              hint={filled.bedId ? undefined : 'Without a bed they wait, and rent starts when they get one.'} />
          )}
          <Field label="Monthly rent (₹)" value={filled.monthlyRent} onChangeText={set('monthlyRent')} error={e.monthlyRent} keyboardType="number-pad" />
          <DateField label="Move-in date" value={f.joinedOn} onChange={set('joinedOn')} error={e.joinedOn} />
          <Field label="Security deposit (₹, optional)" value={f.deposit} onChangeText={set('deposit')} error={e.deposit} keyboardType="number-pad" hint="Refundable" />
        </>
      )}
      {step === last && (
        <>
          <Card>
            <Row title={f.name} subtitle={`${f.studentCode} · ${f.phone} · ${f.email}`} />
            <Row title={`${f.college}, ${f.course}`} subtitle={`Year ${f.year} · born ${date(f.dob)}`} />
            <Row title={`${f.guardianName} (${f.guardianRelation})`} subtitle={`${f.guardianPhone} · emergency: ${f.emergencyName}, ${f.emergencyPhone}`} />
            <Row title={bed ? bed.label : 'No bed yet'} subtitle={`${inr(Number(filled.monthlyRent))} a month from ${date(f.joinedOn)}${Number(f.deposit) > 0 ? ` · deposit ${inr(Number(f.deposit))}` : ''}`} />
          </Card>
          <Toggle label="Invite them to sign in" value={invite} onChange={setInvite} hint="They get a link to choose a password, and then see rent, notices and requests in the app." />
          <Body muted style={{ marginBottom: space.md }}>
            {bed ? "This month's rent is raised now for the days from the move-in date." : 'No rent is raised until they have a bed.'}{Number(f.deposit) > 0 ? ' The deposit is raised as a separate due.' : ''}
          </Body>
        </>
      )}
      <Notice error={create.error} />
      {refused !== null && <Notice message={`${Object.values(e)[0]}. Fix it under "${STUDENT_STEPS[refused]}".`} />}
      {refused !== null && <Button title={`Go to ${STUDENT_STEPS[refused]}`} variant="secondary" onPress={() => setStep(refused)} style={{ marginBottom: space.sm }} />}
      {step === last ? <Button title="Admit resident" onPress={() => { void submit(); }} loading={create.busy} /> : <Button title="Continue" onPress={next} />}
      {step > 0 && <Button title="Back" variant="ghost" onPress={() => setStep(step - 1)} disabled={create.busy} />}
    </Screen>
  );
}

function Edit({ person }: { person: StudentListItem }) {
  const router = useRouter();
  const [f, setF] = useState(() => studentForm(person));
  const save = useAction(students.update);
  const e = save.fieldErrors;
  const set: Set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  async function submit() {
    const errors = validateStudentEdit(f, person);
    save.setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    const patch = toStudentPatch(f, person);
    if (!Object.keys(patch).length || await save.run(person.id, patch)) router.back();
  }

  if (person.closedAt) return <Screen><Body>This account was closed and can no longer be changed.</Body></Screen>;
  return (
    <Screen>
      <Personal f={f} set={set} e={e} />
      <Section title="Guardian & emergency"><Guardian f={f} set={set} e={e} /></Section>
      <Section title="Rent">
        <Field label="Monthly rent (₹)" value={f.monthlyRent} onChangeText={set('monthlyRent')} error={e.monthlyRent} keyboardType="number-pad" hint="Used from the next rent raised. Dues already raised do not change." />
        <DateField label="Move-in date" value={f.joinedOn} onChange={set('joinedOn')} error={e.joinedOn} shortcuts={[]} />
      </Section>
      <Notice error={save.error} />
      {Object.keys(e).length > 0 && <Notice message="Check the fields marked in red." />}
      <Button title="Save changes" onPress={() => { void submit(); }} loading={save.busy} />
    </Screen>
  );
}
