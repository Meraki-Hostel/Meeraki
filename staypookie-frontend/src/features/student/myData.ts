import { services } from '@/services';
import { downloadFile } from '@/lib/export';
import { nowISO, todayISO } from '@/lib/clock';
import { sentenceCase } from '@/lib/format';
import { METHOD_LABEL } from '@/features/owner/FinancePage';
import { DOC_LABEL } from '@/features/manager/StudentProfilePage';

/**
 * A copy of everything a resident can see about themselves, as one JSON file.
 * Built only from calls the student already makes (each is scoped to the signed-in
 * student by the API), so it can never include another resident's records.
 * Internal ids are left out wherever a readable value exists.
 */
export async function buildMyData() {
  const [me, complaints, leaves, visitors, feedback, documents, review] = await Promise.all([
    services.students.me(),
    services.complaints.list(),
    services.leave.list(),
    services.visitors.list(),
    services.feedback.mine(),
    services.documents.mine(),
    services.reviews.mine(),
  ]);
  const s = me.student;
  const periodOf = new Map(me.charges.map((c) => [c.id, c.period]));

  return {
    exportedAt: nowISO(),
    about: 'Your records at StayPookie. Dates are YYYY-MM-DD, amounts are in rupees.',
    profile: {
      name: s.name, studentId: s.studentCode, email: s.email, phone: s.phone, gender: sentenceCase(s.gender), dateOfBirth: s.dob,
      college: s.college, course: s.course, year: s.year, address: s.address, bloodGroup: s.bloodGroup,
      guardian: { name: s.guardianName, relation: s.guardianRelation, phone: s.guardianPhone },
      emergencyContact: { name: s.emergencyName, phone: s.emergencyPhone },
    },
    stay: {
      property: s.propertyName, room: s.roomNumber ?? null, bed: s.bedLabel ?? null, status: sentenceCase(s.status),
      residentSince: s.joinedOn, monthlyRent: s.monthlyRent, outstanding: s.balance,
    },
    charges: me.charges.map((c) => ({
      period: c.period, kind: sentenceCase(c.kind ?? 'rent'), description: c.description, amount: c.amount,
      dueDate: c.dueDate, credit: c.credit, paid: c.paid, balance: c.balance, status: sentenceCase(c.status),
    })),
    payments: me.payments.map((p) => ({
      receiptNo: p.receiptNo, forPeriod: periodOf.get(p.chargeId) ?? null, amount: p.amount, method: METHOD_LABEL[p.method],
      paidOn: p.paidOn, reference: p.reference || null, recordedBy: p.recordedBy, note: p.note ?? null,
    })),
    complaints: complaints.map((c) => ({
      ticketNo: c.ticketNo, title: c.title, description: c.description, category: sentenceCase(c.category),
      priority: sentenceCase(c.priority), status: sentenceCase(c.status), assignedTo: c.assigneeName ?? null,
      raisedAt: c.createdAt, updatedAt: c.updatedAt,
      attachments: (c.attachmentFiles ?? []).map((a) => a.fileName),
      // The API already hides staff-only notes from residents; this is a second guard.
      comments: c.comments.filter((m) => !m.internal).map((m) => ({ by: m.authorName, role: sentenceCase(m.authorRole), at: m.createdAt, text: m.body })),
      history: c.history.map((h) => ({ status: sentenceCase(h.status), by: h.changedBy, at: h.at, note: h.note ?? null })),
    })),
    leave: leaves.map((l) => ({
      from: l.from, to: l.to, destination: l.destination, contactPhone: l.contactPhone, reason: l.reason, status: sentenceCase(l.status),
      decidedBy: l.decidedBy ?? null, decidedAt: l.decidedAt ?? null, decisionReason: l.decisionReason ?? null, requestedAt: l.createdAt,
    })),
    visitors: visitors.map((v) => ({
      visitorName: v.visitorName, visitorPhone: v.visitorPhone, relation: v.relation, date: v.visitDate, time: v.visitTime,
      purpose: v.purpose, status: sentenceCase(v.status), decisionReason: v.decisionReason ?? null,
      checkedInAt: v.checkInAt ?? null, checkedOutAt: v.checkOutAt ?? null, requestedAt: v.createdAt,
    })),
    feedback: feedback.map((f) => ({
      category: sentenceCase(f.category), rating: f.rating, comment: f.comment, anonymous: f.anonymous, givenAt: f.createdAt,
    })),
    publicReview: review.review
      ? { rating: review.review.rating, comment: review.review.comment, postedAt: review.review.createdAt, hostelReply: review.review.reply ?? null, removedBecause: review.review.removedWhy ?? null }
      : null,
    documents: documents.map((d) => ({
      document: DOC_LABEL[d.type], status: sentenceCase(d.status), fileName: d.fileName ?? null,
      sizeKb: d.fileSizeKb ?? null, uploadedAt: d.uploadedAt ?? null, note: d.note ?? null,
    })),
  };
}

export async function downloadMyData(): Promise<void> {
  const data = await buildMyData();
  downloadFile(`my-staypookie-data-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
}
