import { useRouter } from 'expo-router';
import { useState } from 'react';
import { maintenance } from '@/api/services';
import { Body, Button, Chips, Field, Notice, Screen } from '@/components/ui';
import type { MaintenanceCategory, Priority } from '@/contract/domain';
import { useAction } from '@/hooks/api';
import { MAINTENANCE_CATEGORIES, PRIORITIES } from '@/lib/labels';

/** Raise a ticket from a floor round. Assigning staff, vendors and cost estimates stay on the web app. */
export default function NewMaintenanceTicket() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MaintenanceCategory>('electrical');
  const [priority, setPriority] = useState<Priority>('medium');
  const create = useAction(maintenance.create);

  async function submit() {
    const fe: Record<string, string> = {};
    if (title.trim().length < 3) fe.title = 'Title must be at least 3 characters';
    if (!location.trim()) fe.location = 'Where is the problem?';
    if (Object.keys(fe).length) { create.setFieldErrors(fe); return; }
    const input = { title: title.trim(), location: location.trim(), description: description.trim(), category, priority, estimatedCost: 0 };
    if (await create.run(input)) router.back();
  }

  return (
    <Screen>
      <Body muted>The ticket goes to the maintenance list here and on the web app.</Body>
      <Notice error={create.error} />
      <Field label="What needs fixing?" value={title} onChangeText={setTitle} error={create.fieldErrors.title}
        placeholder="e.g. Tube light not working" maxLength={120} />
      <Field label="Location" value={location} onChangeText={setLocation} error={create.fieldErrors.location}
        placeholder="Room 204, 2nd floor corridor…" maxLength={120} />
      <Chips<MaintenanceCategory> label="Category" value={category} onChange={setCategory} options={MAINTENANCE_CATEGORIES} />
      <Chips<Priority> label="Priority" value={priority} onChange={setPriority} options={PRIORITIES} />
      <Field label="Details (optional)" value={description} onChangeText={setDescription} error={create.fieldErrors.description}
        multiline maxLength={2000} />
      <Button title="Create ticket" icon="hammer-outline" onPress={() => { void submit(); }} loading={create.busy} />
    </Screen>
  );
}
