import type { ComplaintView, FeedbackView, LeaveView, StudentDetail, VisitorView } from '@/contract/interfaces';
import type { DocumentRecord } from '@/contract/domain';
import { humanize } from './format';
import { DOCUMENT_LABELS, METHOD_LABELS } from './labels';

export interface MyDataSources {
  me: StudentDetail; complaints: ComplaintView[]; leave: LeaveView[]; visitors: VisitorView[]; feedback: FeedbackView[]; documents: DocumentRecord[];
}

/**
 * Everything a resident can see about themselves, in the same shape as the web's
 * "Download my data" (staypookie-frontend/src/features/student/myData.ts). Internal
 * ids are left out wherever a readable value exists.
 */
export function buildMyData({ me, complaints, leave, visitors, feedback, documents }: MyDataSources, exportedAt: string) {
  const s = me.student;
  const periodOf = new Map(me.charges.map((c) => [c.id, c.period]));
  return {
    exportedAt,
    about: 'Your records at StayPookie. Dates are YYYY-MM-DD, amounts are in rupees.',
    profile: {
      name: s.name, studentId: s.studentCode, email: s.email, phone: s.phone, gender: humanize(s.gender), dateOfBirth: s.dob,
      college: s.college, course: s.course, year: s.year, address: s.address, bloodGroup: s.bloodGroup,
      guardian: { name: s.guardianName, relation: s.guardianRelation, phone: s.guardianPhone },
      emergencyContact: { name: s.emergencyName, phone: s.emergencyPhone },
    },
    stay: {
      property: s.propertyName, room: s.roomNumber ?? null, bed: s.bedLabel ?? null, status: humanize(s.status),
      residentSince: s.joinedOn, monthlyRent: s.monthlyRent, outstanding: s.balance,
    },
    charges: me.charges.map((c) => ({
      period: c.period, kind: humanize(c.kind ?? 'rent'), description: c.description, amount: c.amount,
      dueDate: c.dueDate, paid: c.paid, balance: c.balance, status: humanize(c.status),
    })),
    payments: me.payments.map((p) => ({
      receiptNo: p.receiptNo, forPeriod: periodOf.get(p.chargeId) ?? null, amount: p.amount, method: METHOD_LABELS[p.method],
      paidOn: p.paidOn, reference: p.reference || null, recordedBy: p.recordedBy, note: p.note ?? null,
    })),
    complaints: complaints.map((c) => ({
      ticketNo: c.ticketNo, title: c.title, description: c.description, category: humanize(c.category),
      priority: humanize(c.priority), status: humanize(c.status), assignedTo: c.assigneeName ?? null, raisedAt: c.createdAt, updatedAt: c.updatedAt,
      attachments: (c.attachmentFiles ?? []).map((a) => a.fileName),
      // The API already hides staff-only notes from residents; this is a second guard.
      comments: c.comments.filter((m) => !m.internal).map((m) => ({ by: m.authorName, role: humanize(m.authorRole), at: m.createdAt, text: m.body })),
      history: c.history.map((h) => ({ status: humanize(h.status), by: h.changedBy, at: h.at, note: h.note ?? null })),
    })),
    leave: leave.map((l) => ({
      from: l.from, to: l.to, destination: l.destination, contactPhone: l.contactPhone, reason: l.reason, status: humanize(l.status),
      decidedBy: l.decidedBy ?? null, decidedAt: l.decidedAt ?? null, decisionReason: l.decisionReason ?? null, requestedAt: l.createdAt,
    })),
    visitors: visitors.map((v) => ({
      visitorName: v.visitorName, visitorPhone: v.visitorPhone, relation: v.relation, date: v.visitDate, time: v.visitTime,
      purpose: v.purpose, status: humanize(v.status), decisionReason: v.decisionReason ?? null,
      checkedInAt: v.checkInAt ?? null, checkedOutAt: v.checkOutAt ?? null, requestedAt: v.createdAt,
    })),
    feedback: feedback.map((f) => ({ category: humanize(f.category), rating: f.rating, comment: f.comment, anonymous: f.anonymous, givenAt: f.createdAt })),
    documents: documents.map((d) => ({
      document: DOCUMENT_LABELS[d.type], status: humanize(d.status), fileName: d.fileName ?? null,
      sizeKb: d.fileSizeKb ?? null, uploadedAt: d.uploadedAt ?? null, note: d.note ?? null,
    })),
  };
}
