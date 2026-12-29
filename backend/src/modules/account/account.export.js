import { prisma } from "../../config/prisma.js";
import { requireRole } from "../../utils/scope.js";
import { iso, todayISO } from "../../utils/money.js";
import { toCsv } from "../../utils/csv.js";
import { zip } from "../../utils/zip.js";
import { actorName, logActivity } from "../../utils/sideEffects.js";

// Everything an organization has stored, for its owner: one CSV per kind of
// record, in a ZIP file. Records are matched by the organization's own
// properties (staff by organization), so nothing from another organization can
// be included. Internal ids are replaced by what people use: property code,
// student ID, room and bed, receipt and ticket numbers.
//
// Left out on purpose:
// - passwords, sign-in tokens, push tokens and storage keys;
// - who wrote anonymous feedback (staff never see it in the app either);
// - the uploaded document files themselves: they can be large and live in file
//   storage, so documents.csv lists them and they are downloaded from the app;
// - payout account bank details (the owner sees them in Payout accounts).

const at = (d) => (d ? d.toISOString() : "");
const day = (d) => (d ? iso(d) : "");

function slug(name) {
  const s = String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return s || "organization";
}

const README = (orgName, exportedAt) => [
  `StayPookie data export for ${orgName}`,
  `Made on ${exportedAt}.`,
  "",
  "One CSV file per kind of record, for every property in the organization.",
  "Times are in UTC (ISO 8601); dates are YYYY-MM-DD; amounts are in whole rupees.",
  "Students are named by their student ID, properties by their code.",
  "",
  "Not included: passwords and sign-in data, who wrote anonymous feedback,",
  "and the uploaded document files (documents.csv lists them; open them in the app).",
  "",
  "Payments lists every payment with its status. Only captured and simulated",
  "payments count toward what was paid; pending and processed refunds reduce it.",
  "",
].join("\r\n");

/** Builds the export for the signed-in owner. Returns the file name and the ZIP bytes. */
export async function exportOrganization(auth) {
  requireRole(auth, "owner");
  const org = await prisma.organization.findUnique({ where: { id: auth.orgId }, select: { name: true } });
  const properties = await prisma.property.findMany({ where: { orgId: auth.orgId }, orderBy: { code: "asc" } });
  const inOrg = { propertyId: { in: properties.map((p) => p.id) } };

  const [rooms, beds, students, staff, charges, payments, refunds, complaints, comments, history, leave, visitors,
    maintenance, inventory, movements, announcements, events, feedback, documents, emergencies] = await Promise.all([
    prisma.room.findMany({ where: inOrg, orderBy: [{ propertyId: "asc" }, { number: "asc" }] }),
    prisma.bed.findMany({ where: inOrg, orderBy: [{ roomId: "asc" }, { label: "asc" }] }),
    prisma.studentProfile.findMany({ where: inOrg, orderBy: { studentCode: "asc" } }),
    prisma.staffMember.findMany({ where: { orgId: auth.orgId }, orderBy: { name: "asc" } }),
    prisma.rentCharge.findMany({ where: inOrg, orderBy: [{ period: "asc" }, { createdAt: "asc" }] }),
    prisma.payment.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
    prisma.refund.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
    prisma.complaint.findMany({ where: inOrg, orderBy: { createdAt: "asc" }, include: { _count: { select: { attachments: true } } } }),
    prisma.complaintComment.findMany({ where: { complaint: inOrg }, orderBy: { createdAt: "asc" } }),
    prisma.complaintHistory.findMany({ where: { complaint: inOrg }, orderBy: { at: "asc" } }),
    prisma.leaveRequest.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
    prisma.visitorRequest.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
    prisma.maintenanceTicket.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
    prisma.inventoryItem.findMany({ where: inOrg, orderBy: [{ propertyId: "asc" }, { sku: "asc" }] }),
    prisma.inventoryTransaction.findMany({ where: inOrg, orderBy: { at: "asc" } }),
    prisma.announcement.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
    prisma.hostelEvent.findMany({ where: inOrg, orderBy: { date: "asc" } }),
    prisma.feedback.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
    prisma.documentRecord.findMany({ where: inOrg, orderBy: { createdAt: "asc" }, include: { upload: { select: { fileName: true, sizeBytes: true, createdAt: true } } } }),
    prisma.emergencyAlert.findMany({ where: inOrg, orderBy: { createdAt: "asc" } }),
  ]);

  const byId = (list) => new Map(list.map((x) => [x.id, x]));
  const propertyOf = byId(properties);
  const roomOf = byId(rooms);
  const bedOf = byId(beds);
  const studentOf = byId(students);
  const staffOf = byId(staff);
  const chargeOf = byId(charges);
  const paymentOf = byId(payments);
  const complaintOf = byId(complaints);
  const itemOf = byId(inventory);
  const bedsIn = new Map();
  for (const b of beds) bedsIn.set(b.roomId, (bedsIn.get(b.roomId) ?? 0) + 1);

  const code = (propertyId) => propertyOf.get(propertyId)?.code ?? "";
  const studentCode = (id) => studentOf.get(id)?.studentCode ?? "";
  const studentName = (id) => studentOf.get(id)?.name ?? "";
  const staffName = (id) => (id ? staffOf.get(id)?.name ?? "" : "");
  const ticket = (id) => complaintOf.get(id)?.ticketNo ?? "";

  const files = [
    ["properties.csv", properties, [
      ["Code", (p) => p.code], ["Name", (p) => p.name], ["Type", (p) => p.type], ["Status", (p) => p.status],
      ["Address", (p) => p.address], ["Locality", (p) => p.locality], ["City", (p) => p.city], ["Pincode", (p) => p.pincode],
      ["Phone", (p) => p.phone], ["Base rent", (p) => p.baseRent], ["Amenities", (p) => p.amenities.join("; ")],
      ["Manager", (p) => staffName(p.managerStaffId)], ["Opened on", (p) => day(p.openedOn)], ["Created at", (p) => at(p.createdAt)],
    ]],
    ["rooms.csv", rooms, [
      ["Property", (r) => code(r.propertyId)], ["Room", (r) => r.number], ["Floor", (r) => r.floor], ["Type", (r) => r.type],
      ["Rent", (r) => r.rent], ["AC", (r) => r.ac], ["Attached bath", (r) => r.attachedBath], ["Status", (r) => r.status],
      ["Beds", (r) => bedsIn.get(r.id) ?? 0],
    ]],
    ["beds.csv", beds, [
      ["Property", (b) => code(b.propertyId)], ["Room", (b) => roomOf.get(b.roomId)?.number ?? ""], ["Bed", (b) => b.label],
      ["Status", (b) => b.status], ["Student ID", (b) => studentCode(b.studentId)], ["Blocked because", (b) => b.unavailableReason ?? ""],
    ]],
    ["students.csv", students, [
      ["Student ID", (s) => s.studentCode], ["Name", (s) => s.name], ["Email", (s) => s.email], ["Phone", (s) => s.phone],
      ["Gender", (s) => s.gender], ["Date of birth", (s) => day(s.dob)], ["College", (s) => s.college], ["Course", (s) => s.course],
      ["Year", (s) => s.year], ["Property", (s) => code(s.propertyId)], ["Room", (s) => roomOf.get(s.roomId)?.number ?? ""],
      ["Bed", (s) => bedOf.get(s.bedId)?.label ?? ""], ["Status", (s) => s.status], ["Joined on", (s) => day(s.joinedOn)],
      ["Monthly rent", (s) => s.monthlyRent], ["Address", (s) => s.address], ["Blood group", (s) => s.bloodGroup],
      ["Guardian", (s) => s.guardianName], ["Guardian relation", (s) => s.guardianRelation], ["Guardian phone", (s) => s.guardianPhone],
      ["Emergency contact", (s) => s.emergencyName], ["Emergency phone", (s) => s.emergencyPhone],
      ["Account closed on", (s) => day(s.closedAt)], ["Created at", (s) => at(s.createdAt)],
    ]],
    ["staff.csv", staff, [
      ["Name", (s) => s.name], ["Role", (s) => s.role], ["Property", (s) => (s.propertyId ? code(s.propertyId) : "All properties")],
      ["Phone", (s) => s.phone], ["Email", (s) => s.email], ["Shift", (s) => s.shift], ["Status", (s) => s.status], ["Joined on", (s) => day(s.joinedOn)],
    ]],
    ["charges.csv", charges, [
      ["Property", (c) => code(c.propertyId)], ["Student ID", (c) => studentCode(c.studentId)], ["Student", (c) => studentName(c.studentId)],
      ["Kind", (c) => c.kind], ["Period", (c) => c.period], ["Amount", (c) => c.amount], ["Due date", (c) => day(c.dueDate)],
      ["Description", (c) => c.description], ["Raised by", (c) => c.createdBy], ["Created at", (c) => at(c.createdAt)],
    ]],
    ["payments.csv", payments, [
      ["Receipt no", (p) => p.receiptNo], ["Property", (p) => code(p.propertyId)], ["Student ID", (p) => studentCode(p.studentId)],
      ["Student", (p) => studentName(p.studentId)], ["For period", (p) => chargeOf.get(p.chargeId)?.period ?? ""],
      ["Charge kind", (p) => chargeOf.get(p.chargeId)?.kind ?? ""], ["Amount", (p) => p.amount], ["Method", (p) => p.method],
      ["Status", (p) => p.status], ["Paid on", (p) => day(p.paidOn)], ["Reference", (p) => p.reference],
      ["Gateway payment ID", (p) => p.gatewayPaymentId ?? ""], ["Recorded by", (p) => p.recordedBy], ["Note", (p) => p.note ?? ""],
      ["Created at", (p) => at(p.createdAt)],
    ]],
    ["refunds.csv", refunds, [
      ["Refund no", (r) => r.refundNo], ["Receipt no", (r) => paymentOf.get(r.paymentId)?.receiptNo ?? ""], ["Property", (r) => code(r.propertyId)],
      ["Student ID", (r) => studentCode(r.studentId)], ["Amount", (r) => r.amount], ["Reason", (r) => r.reason], ["Method", (r) => r.method],
      ["Status", (r) => r.status], ["Charge reduced", (r) => r.adjustCharge], ["Created by", (r) => r.createdBy], ["Created at", (r) => at(r.createdAt)],
    ]],
    ["complaints.csv", complaints, [
      ["Ticket no", (c) => c.ticketNo], ["Property", (c) => code(c.propertyId)], ["Student ID", (c) => studentCode(c.studentId)],
      ["Student", (c) => studentName(c.studentId)], ["Room", (c) => roomOf.get(c.roomId)?.number ?? ""], ["Category", (c) => c.category],
      ["Title", (c) => c.title], ["Description", (c) => c.description], ["Priority", (c) => c.priority], ["Status", (c) => c.status],
      ["Assigned to", (c) => staffName(c.assigneeStaffId)], ["Attachments", (c) => c._count.attachments],
      ["Created at", (c) => at(c.createdAt)], ["Updated at", (c) => at(c.updatedAt)],
    ]],
    ["complaint_comments.csv", comments, [
      ["Ticket no", (m) => ticket(m.complaintId)], ["At", (m) => at(m.createdAt)], ["By", (m) => m.authorName], ["Role", (m) => m.authorRole],
      ["Staff only", (m) => m.internal], ["Comment", (m) => m.body],
    ]],
    ["complaint_history.csv", history, [
      ["Ticket no", (h) => ticket(h.complaintId)], ["At", (h) => at(h.at)], ["Status", (h) => h.status], ["By", (h) => h.changedBy], ["Note", (h) => h.note ?? ""],
    ]],
    ["leave.csv", leave, [
      ["Property", (l) => code(l.propertyId)], ["Student ID", (l) => studentCode(l.studentId)], ["Student", (l) => studentName(l.studentId)],
      ["From", (l) => day(l.fromDate)], ["To", (l) => day(l.toDate)], ["Destination", (l) => l.destination], ["Contact phone", (l) => l.contactPhone],
      ["Reason", (l) => l.reason], ["Status", (l) => l.status], ["Decided by", (l) => l.decidedBy ?? ""], ["Decided at", (l) => at(l.decidedAt)],
      ["Decision note", (l) => l.decisionReason ?? ""], ["Requested at", (l) => at(l.createdAt)],
    ]],
    ["visitors.csv", visitors, [
      ["Property", (v) => code(v.propertyId)], ["Student ID", (v) => studentCode(v.studentId)], ["Student", (v) => studentName(v.studentId)],
      ["Visitor", (v) => v.visitorName], ["Visitor phone", (v) => v.visitorPhone], ["Relation", (v) => v.relation], ["Date", (v) => day(v.visitDate)],
      ["Time", (v) => v.visitTime], ["Purpose", (v) => v.purpose], ["Source", (v) => v.source], ["Status", (v) => v.status],
      ["Decided by", (v) => v.decidedBy ?? ""], ["Decision note", (v) => v.decisionReason ?? ""], ["Checked in at", (v) => at(v.checkInAt)],
      ["Checked out at", (v) => at(v.checkOutAt)], ["Created by", (v) => v.createdBy], ["Created at", (v) => at(v.createdAt)],
    ]],
    ["maintenance.csv", maintenance, [
      ["Ticket no", (t) => t.ticketNo], ["Property", (t) => code(t.propertyId)], ["Title", (t) => t.title], ["Description", (t) => t.description],
      ["Category", (t) => t.category], ["Location", (t) => t.location], ["Priority", (t) => t.priority], ["Status", (t) => t.status],
      ["Assigned to", (t) => staffName(t.assigneeStaffId)], ["Vendor", (t) => t.vendor ?? ""], ["Estimated cost", (t) => t.estimatedCost],
      ["Actual cost", (t) => t.actualCost ?? ""], ["Created by", (t) => t.createdBy], ["Created at", (t) => at(t.createdAt)], ["Updated at", (t) => at(t.updatedAt)],
    ]],
    ["inventory.csv", inventory, [
      ["Property", (i) => code(i.propertyId)], ["SKU", (i) => i.sku], ["Item", (i) => i.name], ["Category", (i) => i.category], ["Unit", (i) => i.unit],
      ["Quantity", (i) => i.quantity], ["Reorder level", (i) => i.reorderLevel], ["Unit cost", (i) => i.unitCost],
    ]],
    ["inventory_movements.csv", movements, [
      ["Property", (m) => code(m.propertyId)], ["SKU", (m) => itemOf.get(m.itemId)?.sku ?? ""], ["Item", (m) => itemOf.get(m.itemId)?.name ?? ""],
      ["In or out", (m) => m.type], ["Quantity", (m) => m.quantity], ["Note", (m) => m.note], ["By", (m) => m.by], ["At", (m) => at(m.at)],
    ]],
    ["announcements.csv", announcements, [
      ["Property", (a) => code(a.propertyId)], ["Title", (a) => a.title], ["Message", (a) => a.body], ["Category", (a) => a.category],
      ["Audience", (a) => (a.audienceType === "all" ? "Everyone" : `${a.audienceType}: ${a.audienceValues.join(", ")}`)],
      ["Status", (a) => a.status], ["Author", (a) => a.author], ["Published at", (a) => at(a.publishedAt)], ["Created at", (a) => at(a.createdAt)],
    ]],
    ["events.csv", events, [
      ["Property", (e) => code(e.propertyId)], ["Title", (e) => e.title], ["Description", (e) => e.description], ["Category", (e) => e.category],
      ["Date", (e) => day(e.date)], ["Starts", (e) => e.startTime], ["Ends", (e) => e.endTime], ["Location", (e) => e.location],
      ["Capacity", (e) => e.capacity], ["Expected attendance", (e) => e.expectedAttendance], ["Status", (e) => e.status], ["Created by", (e) => e.createdBy],
    ]],
    ["feedback.csv", feedback, [
      ["Property", (f) => code(f.propertyId)],
      ["Student ID", (f) => (f.anonymous ? "" : studentCode(f.studentId))], ["Student", (f) => (f.anonymous ? "Anonymous" : studentName(f.studentId))],
      ["Category", (f) => f.category], ["Rating", (f) => f.rating], ["Comment", (f) => f.comment], ["Given at", (f) => at(f.createdAt)],
    ]],
    ["documents.csv", documents, [
      ["Property", (d) => code(d.propertyId)], ["Student ID", (d) => studentCode(d.studentId)], ["Student", (d) => studentName(d.studentId)],
      ["Document", (d) => d.type], ["Status", (d) => d.status], ["File name", (d) => d.upload?.fileName ?? ""],
      ["Size (KB)", (d) => (d.upload ? Math.ceil(d.upload.sizeBytes / 1024) : "")], ["Uploaded at", (d) => at(d.upload?.createdAt)],
      ["Reviewed by", (d) => d.reviewedBy ?? ""], ["Reviewed at", (d) => at(d.reviewedAt)], ["Note", (d) => d.note ?? ""],
    ]],
    ["emergency_alerts.csv", emergencies, [
      ["Property", (e) => code(e.propertyId)], ["Student ID", (e) => studentCode(e.studentId)], ["Student", (e) => studentName(e.studentId)],
      ["Type", (e) => e.type], ["Message", (e) => e.message], ["Location", (e) => e.location], ["Status", (e) => e.status],
      ["Acknowledged by", (e) => e.acknowledgedBy ?? ""], ["Acknowledged at", (e) => at(e.acknowledgedAt)], ["Resolved by", (e) => e.resolvedBy ?? ""],
      ["Resolved at", (e) => at(e.resolvedAt)], ["Resolution note", (e) => e.resolutionNote ?? ""], ["Raised at", (e) => at(e.createdAt)],
    ]],
  ];

  const now = new Date();
  const today = todayISO(now);
  const archive = zip([
    { name: "README.txt", content: README(org.name, now.toISOString()) },
    ...files.map(([name, rows, columns]) => ({ name, content: toCsv(rows, columns) })),
  ], now);

  const who = await actorName(auth);
  await prisma.$transaction((tx) => logActivity(tx, auth, who, "settings", `${who} downloaded all organization data`, null, "/owner/settings"));

  return { fileName: `staypookie-${slug(org.name)}-${today}.zip`, content: archive };
}
