import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, Trash2, UserPlus } from 'lucide-react';
import { services } from '@/services';
import type { EnquiryInput } from '@/services/interfaces';
import type { Enquiry, EnquirySource, EnquiryStatus } from '@/types/domain';
import { useQuery } from '@/hooks/useQuery';
import { useMutation } from '@/hooks/useMutation';
import { useDebounced } from '@/hooks/misc';
import { useConfirm } from '@/app/providers/ConfirmProvider';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button, IconButton } from '@/components/ui/Button';
import { Checkbox, Input, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { FilterBar, FilterSelect, SearchInput } from '@/components/ui/FilterBar';
import { statusOptions } from '@/components/ui/StatusBadge';
import { EmptyState, QueryBoundary, Skeleton } from '@/components/ui/States';
import { currentPeriod, recentPeriods, upcomingMonths } from '@/lib/clock';
import { formatDateTime, formatINR, formatPeriod, formatPhone } from '@/lib/format';

const SOURCE: Record<EnquirySource, string> = { page: 'Hostel page', qr: 'QR code', referral: 'Referral', walk_in: 'Walk-in', phone: 'Phone call' };
type Scope = 'owner' | 'manager';

/** "after 25 min", "after 3 h", "after 2 days" */
function replyTime(e: Enquiry): string | null {
  if (!e.firstReplyAt || e.addedBy) return null;
  const min = Math.max(1, Math.round((Date.parse(e.firstReplyAt) - Date.parse(e.createdAt)) / 60000));
  if (min < 60) return `Replied after ${min} min`;
  if (min < 48 * 60) return `Replied after ${Math.round(min / 60)} h`;
  return `Replied after ${Math.round(min / 1440)} days`;
}

function AddEnquiryModal({ open, onClose, scope, properties }: { open: boolean; onClose: () => void; scope: Scope; properties: Array<{ id: string; name: string }> }) {
  const blank = { name: '', phone: '', source: 'walk_in' as EnquiryInput['source'], parent: false, moveInMonth: '', budget: '', propertyId: '' };
  const [f, setF] = useState(blank);
  const add = useMutation(services.enquiries.create, { success: 'Enquiry added.', onSuccess: onClose });
  const { clearErrors } = add;
  useEffect(() => { if (open) { setF(blank); clearErrors(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const e = add.fieldErrors;
  return (
    <Modal open={open} onClose={onClose} title="Add an enquiry" description="For someone who walked in or called."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={add.pending} onClick={() => void add.run({ name: f.name, phone: f.phone, source: f.source, filledBy: f.parent ? 'parent' : 'adult', moveInMonth: f.moveInMonth || undefined, budget: Number(f.budget) || undefined, propertyId: f.propertyId || undefined })}>Add enquiry</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {scope === 'owner' && <Select className="sm:col-span-2" label="Property" required placeholder="Choose a property" value={f.propertyId} onChange={(ev) => setF({ ...f, propertyId: ev.target.value })} error={e.propertyId} options={properties.map((p) => ({ value: p.id, label: p.name }))} />}
        <Input label="Name" required maxLength={80} value={f.name} onChange={(ev) => setF({ ...f, name: ev.target.value })} error={e.name} />
        <Input label="Mobile number" required inputMode="tel" maxLength={16} value={f.phone} onChange={(ev) => setF({ ...f, phone: ev.target.value })} error={e.phone} />
        <Select label="How they asked" value={f.source} onChange={(ev) => setF({ ...f, source: ev.target.value as EnquiryInput['source'] })} options={[{ value: 'walk_in', label: 'Walked in' }, { value: 'phone', label: 'Phone call' }]} />
        <Select label="Move-in month" placeholder="Not sure yet" value={f.moveInMonth} onChange={(ev) => setF({ ...f, moveInMonth: ev.target.value })} error={e.moveInMonth} options={upcomingMonths(12).map((m) => ({ value: m, label: formatPeriod(m) }))} />
        <Input label="Budget per month (₹)" type="number" min={0} value={f.budget} onChange={(ev) => setF({ ...f, budget: ev.target.value })} error={e.budget} />
        <Checkbox className="sm:col-span-2" label="This is the parent’s name and number" description="For anyone under 18, take the parent’s number." checked={f.parent} onChange={(ev) => setF({ ...f, parent: ev.target.checked })} />
      </div>
    </Modal>
  );
}

/** An enquiry counts as "moved in" only when it points at the resident, so the numbers can be checked. */
function MoveInModal({ enquiry, onClose, scope }: { enquiry: Enquiry | null; onClose: () => void; scope: Scope }) {
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState('');
  const q = useQuery(() => (enquiry ? services.enquiries.residents(enquiry.id) : Promise.resolve([])), [enquiry?.id]);
  const match = q.data?.find((r) => r.likely);
  const id = enquiry?.id;
  useEffect(() => { setStudentId(match?.id ?? ''); }, [id, match?.id]);
  const save = useMutation(services.enquiries.setStatus, { success: (e) => `${e.name} is linked to resident ${e.studentName}.`, onSuccess: onClose });
  return (
    <Modal open={!!enquiry} onClose={onClose} title={`${enquiry?.name ?? ''} moved in`} description="Link the enquiry to the resident."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={save.pending} disabled={!studentId} onClick={() => enquiry && void save.run(enquiry.id, 'moved_in', studentId)}>Link resident</Button></>}>
      <Select label="Resident" required placeholder={q.loading ? 'Loading…' : 'Choose a resident'} value={studentId} onChange={(e) => setStudentId(e.target.value)} error={save.fieldErrors.studentId ?? q.error ?? undefined}
        hint={match ? `${match.name} has the same phone number.` : undefined} options={(q.data ?? []).map((r) => ({ value: r.id, label: r.name }))} />
      {scope === 'manager'
        ? <p className="mt-4 text-sm text-bark">Not added yet? <button type="button" className="font-medium text-clay-700 hover:underline" onClick={() => navigate('/manager/students', { state: { openWizard: true, enquiry } })}>Add them as a new student</button></p>
        : <p className="mt-4 text-sm text-dust">Not in the list? The manager adds new residents on their Students page.</p>}
    </Modal>
  );
}

function MonthSummary({ month, propertyId }: { month: string; propertyId: string }) {
  const q = useQuery(() => services.enquiries.summary({ month, propertyId: propertyId || undefined }), [month, propertyId]);
  return (
    <Card className="mb-5 p-5">
      <CardHeader title={`Enquiries received in ${formatPeriod(month)}`} subtitle="Visits and move-ins count people from this month, even if they came later." />
      <QueryBoundary query={q} skeleton={<Skeleton className="mt-4 h-24" />}>
        {(s) => s.total.enquiries === 0 ? <p className="mt-3 text-sm text-dust">None this month.</p> : (
          <table className="mt-3 w-full max-w-xl text-sm">
            <thead><tr className="text-left text-dust"><th scope="col" className="py-2 font-medium">Source</th>{['Enquiries', 'Visits', 'Move-ins'].map((h) => <th key={h} scope="col" className="py-2 text-right font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line border-y border-line tabular-nums">
              {s.bySource.filter((r) => r.enquiries).map((r) => <tr key={r.source}><th scope="row" className="py-2 text-left font-normal">{SOURCE[r.source]}</th><td className="text-right">{r.enquiries}</td><td className="text-right">{r.visits}</td><td className="text-right">{r.moveIns}</td></tr>)}
            </tbody>
            <tfoot className="font-semibold tabular-nums"><tr><th scope="row" className="py-2 text-left">Total</th><td className="text-right">{s.total.enquiries}</td><td className="text-right">{s.total.visits}</td><td className="text-right">{s.total.moveIns}</td></tr></tfoot>
          </table>
        )}
      </QueryBoundary>
    </Card>
  );
}

export function EnquiriesBoard({ scope }: { scope: Scope }) {
  const confirm = useConfirm();
  const [status, setStatus] = useState('');
  const [property, setProperty] = useState('');
  const [month, setMonth] = useState('');
  const [search, setSearch] = useState('');
  const ds = useDebounced(search).trim().toLowerCase();
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState<Enquiry | null>(null);

  const list = useQuery(() => services.enquiries.list({ status: (status || undefined) as EnquiryStatus | undefined, month: month || undefined, propertyId: property || undefined }), [status, month, property]);
  const props = useQuery(() => (scope === 'owner' ? services.properties.list() : Promise.resolve([])), [scope]);
  const change = useMutation(services.enquiries.setStatus);
  const del = useMutation(services.enquiries.remove, { success: 'Enquiry deleted.' });
  const undo = useMutation(services.enquiries.cancelReward, { success: 'Reward cancelled. You can link the right resident now.' });
  const rows = useMemo(() => (list.data ?? []).filter((e) => !ds || `${e.name} ${e.phone} ${e.studentName ?? ''}`.toLowerCase().includes(ds)), [list.data, ds]);

  const pick = (e: Enquiry, to: EnquiryStatus) => { if (to === 'moved_in') setMoving(e); else void change.run(e.id, to); };
  const remove = async (e: Enquiry) => {
    if (await confirm({ title: `Delete the enquiry from ${e.name}?`, message: 'Their name and number are removed for good, and the monthly numbers go down by one.', confirmLabel: 'Delete', tone: 'danger' })) void del.run(e.id);
  };

  const cancelReward = async (e: Enquiry) => {
    if (await confirm({
      title: `Cancel ${e.referrerName}’s reward?`,
      message: `The ${formatINR(e.rewardAmount ?? 0)} reward is taken back. Any part already taken off their rent is due again, and a late fee can follow if that rent is overdue. ${e.phone ? `The link to ${e.studentName ?? 'the resident'} is removed too. If you link the same person again, the reward is given again.` : ''}`,
      confirmLabel: 'Cancel reward', cancelLabel: 'Keep reward', tone: 'danger',
    })) void undo.run(e.id);
  };

  const columns: Column<Enquiry>[] = [
    { key: 'name', header: 'Person', cell: (e) => <div className="min-w-[150px]"><p className="font-medium">{e.name || 'Details removed'}</p>{e.filledBy === 'parent' && <p className="text-xs text-dust">Parent</p>}{e.phone && <a href={`tel:+91${e.phone}`} className="inline-flex items-center gap-1 text-sm text-clay-700 hover:underline"><Phone className="size-3.5" aria-hidden />{formatPhone(e.phone)}</a>}</div>, sortValue: (e) => e.name },
    { key: 'wants', header: 'Move-in · budget', cell: (e) => <div><p>{e.moveInMonth ? formatPeriod(e.moveInMonth) : 'Not sure yet'}</p><p className="text-xs text-dust">{e.budget ? `${formatINR(e.budget)} a month` : 'No budget given'}</p></div>, sortValue: (e) => e.moveInMonth ?? '9999' },
    { key: 'source', header: 'Source', cell: (e) => <div><p>{SOURCE[e.source]}{e.referrerName && ` by ${e.referrerName}`}</p>{e.referrerName && <p className="text-xs text-dust">{formatINR(e.rewardAmount ?? 0)} reward {e.rewardGiven ? 'given' : 'after first rent'}</p>}{scope === 'owner' && e.rewardGiven && <button type="button" disabled={undo.pending} onClick={() => void cancelReward(e)} className="text-xs font-medium text-brick hover:underline disabled:opacity-50">Cancel reward</button>}<p className="text-xs text-dust">{scope === 'owner' ? e.propertyName : e.addedBy ? `Added by ${e.addedBy}` : null}</p></div>, sortValue: (e) => e.source },
    { key: 'received', header: 'Received', cell: (e) => <div><p>{formatDateTime(e.createdAt)}</p><p className={e.status === 'new' ? 'text-xs font-medium text-brick' : 'text-xs text-dust'}>{replyTime(e) ?? (e.status === 'new' ? 'Not contacted yet' : null)}</p></div>, sortValue: (e) => e.createdAt },
    { key: 'status', header: 'Status', cell: (e) => (
      <div className="w-40">
        <Select label={`Status of ${e.name}`} hideLabel value={e.status} disabled={!e.phone || e.rewardGiven || change.pending} onChange={(ev) => pick(e, ev.target.value as EnquiryStatus)} options={statusOptions('enquiry')} />
        {e.studentName && <p className="mt-1 text-xs text-dust">Resident: {e.studentName}</p>}
      </div>) },
    { key: 'del', header: '', align: 'right', cell: (e) => (e.studentId ? null : <IconButton label={`Delete the enquiry from ${e.name}`} onClick={() => void remove(e)}><Trash2 className="size-4" /></IconButton>) },
  ];

  return (
    <>
      <PageHeader title="Enquiries" subtitle="People who asked about a bed, from your hostel page, the QR code, walk-ins and calls."
        actions={<Button icon={<UserPlus className="size-4" />} onClick={() => setAdding(true)}>Add walk-in or call</Button>} />
      <MonthSummary month={month || currentPeriod()} propertyId={property} />
      <Card className="p-4 sm:p-5">
        <FilterBar className="mb-4">
          <SearchInput className="basis-full sm:basis-auto" value={search} onChange={setSearch} placeholder="Name or number" label="Search enquiries" />
          {scope === 'owner' && <FilterSelect label="Properties" value={property} onChange={setProperty} options={(props.data ?? []).map((p) => ({ value: p.id, label: p.name }))} />}
          <FilterSelect label="Statuses" value={status} onChange={setStatus} options={statusOptions('enquiry')} />
          <FilterSelect label="Months" value={month} onChange={setMonth} options={recentPeriods(12).reverse().map((m) => ({ value: m, label: formatPeriod(m) }))} />
        </FilterBar>
        <DataTable caption="Enquiries" columns={columns} rows={list.data ? rows : undefined} loading={list.loading} error={list.error} onRetry={list.reload} rowKey={(e) => e.id} pageSize={15}
          empty={<EmptyState title={status || month || property || ds ? 'No enquiries match' : 'No enquiries yet'} message={status || month || property || ds ? 'Try clearing a filter.' : 'New enquiries from your public hostel page appear here. You can also add walk-ins and calls.'} />} />
        <p className="mt-4 text-xs text-dust">Enquiries from people who don&apos;t move in are deleted 12 months after the last change.</p>
      </Card>
      <AddEnquiryModal open={adding} onClose={() => setAdding(false)} scope={scope} properties={props.data ?? []} />
      <MoveInModal enquiry={moving} onClose={() => setMoving(null)} scope={scope} />
    </>
  );
}
