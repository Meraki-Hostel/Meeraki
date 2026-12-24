import { complaints, staff } from '@/api/services';
import { Body, Chips, Notice, Section } from '@/components/ui';
import type { ComplaintView } from '@/contract/interfaces';
import { useAction, useApi } from '@/hooks/api';
import { assignableStaff, staffOptions, toAssigneeId, UNASSIGNED } from '@/lib/staff';

/** Staff pick who looks after a complaint. Not shown once the complaint is closed. */
export function AssignStaff({ complaint }: { complaint: ComplaintView }) {
  const team = useApi(['staff', complaint.propertyId], () => staff.list({ propertyId: complaint.propertyId }));
  const update = useAction(complaints.update);
  const people = assignableStaff(team.data ?? [], complaint.propertyId);

  if (team.error) return <Section title="Assigned to"><Notice error={team.error} /></Section>;
  if (!team.data) return null;
  if (people.length === 0) {
    return <Section title="Assigned to"><Body muted>No staff at this property yet. Add them on the web app.</Body></Section>;
  }

  return (
    <Section title="Assigned to">
      <Notice error={update.error} />
      <Chips<string>
        value={complaint.assigneeStaffId ?? UNASSIGNED}
        options={staffOptions(people)}
        onChange={(choice) => {
          if (choice !== (complaint.assigneeStaffId ?? UNASSIGNED)) void update.run(complaint.id, { assigneeStaffId: toAssigneeId(choice) });
        }} />
      <Notice message={update.fieldErrors.assigneeStaffId} />
    </Section>
  );
}
