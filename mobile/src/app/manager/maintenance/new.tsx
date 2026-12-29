import { useRouter } from 'expo-router';
import { useState } from 'react';
import { maintenance, staff } from '@/api/services';
import { useUser } from '@/auth/session';
import { Select } from '@/components/Select';
import { Button, Chips, Field, Notice, Screen } from '@/components/ui';
import type { MaintenanceCategory, Priority } from '@/contract/domain';
import { useAction, useApi } from '@/hooks/api';
import { MAINTENANCE_CATEGORIES, PRIORITIES } from '@/lib/labels';
import { UNASSIGNED, staffOptions, ticketStaff, toAssigneeId } from '@/lib/staff';

/** Raise a ticket. Who does it and what it costs can be filled in now or later. */
export default function NewMaintenanceTicket() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MaintenanceCategory>('electrical');
  const [priority, setPriority] = useState<Priority>('medium');
  const [who, setWho] = useState(UNASSIGNED);
  const [vendor, setVendor] = useState('');
  const [estimate, setEstimate] = useState('');
  const { propertyId = '' } = useUser();
  const team = useApi(['staff', propertyId], () => staff.list());
  const create = useAction(maintenance.create);

  async function submit() {
    const fe: Record<string, string> = {};
    if (title.trim().length < 3) fe.title = 'Title must be at least 3 characters';
    if (!location.trim()) fe.location = 'Where is the problem?';
    if (estimate.trim() && !/^\d+$/.test(estimate.trim())) fe.estimatedCost = 'Enter whole rupees, or leave it empty';
    if (Object.keys(fe).length) { create.setFieldErrors(fe); return; }
    const input = {
      title: title.trim(), location: location.trim(), description: description.trim(), category, priority, estimatedCost: Number(estimate) || 0,
      assigneeStaffId: toAssigneeId(who) ?? undefined, vendor: vendor.trim() || undefined,
    };
    if (await create.run(input)) router.back();
  }

  return (
    <Screen>
      <Notice error={create.error} />
      <Field label="What needs fixing?" value={title} onChangeText={setTitle} error={create.fieldErrors.title}
        placeholder="e.g. Tube light not working" maxLength={120} />
      <Field label="Location" value={location} onChangeText={setLocation} error={create.fieldErrors.location}
        placeholder="Room 204, 2nd floor corridor…" maxLength={120} />
      <Chips<MaintenanceCategory> label="Category" value={category} onChange={setCategory} options={MAINTENANCE_CATEGORIES} />
      <Chips<Priority> label="Priority" value={priority} onChange={setPriority} options={PRIORITIES} />
      <Field label="Details (optional)" value={description} onChangeText={setDescription} error={create.fieldErrors.description}
        multiline maxLength={2000} />
      <Select<string> label="Assign to" value={who} onChange={setWho} error={create.fieldErrors.assigneeStaffId ?? team.error?.message} options={staffOptions(ticketStaff(team.data ?? [], propertyId))} />
      <Field label="Outside vendor (optional)" value={vendor} onChangeText={setVendor} error={create.fieldErrors.vendor} maxLength={120} />
      <Field label="Estimated cost (₹, optional)" value={estimate} onChangeText={setEstimate} error={create.fieldErrors.estimatedCost} keyboardType="number-pad" />
      <Button title="Create ticket" icon="hammer-outline" onPress={() => { void submit(); }} loading={create.busy} />
    </Screen>
  );
}
