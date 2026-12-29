import { prisma } from "../../config/prisma.js";
import { invalid } from "../../utils/ApiError.js";
import { requireRole } from "../../utils/scope.js";
import { isEmail, isIndianPhone, normalizePhone } from "../../utils/validators.js";
import { logActivity } from "../../utils/sideEffects.js";
import { PRICING, monthlyAmount } from "./pricing.js";

// Billing defaults follow the agreed rules: rent raised on the 1st and due on the
// 5th, first month pro-rated, late fee OFF until the owner sets a flat amount.
export const DEFAULT_SETTINGS = {
  legalName: "", contactEmail: "", contactPhone: "", address: "", gstin: "", website: "",
  timezone: "Asia/Kolkata", currency: "INR",
  rentDueDay: 5,
  lateFeeFlat: 0,
  lateFeeGraceDays: 3,
  prorateFirstMonth: true,
  notifications: { paymentReceived: true, newComplaint: true, leaveRequests: false, lowStock: true, weeklySummary: false },
  security: { twoFactor: false, sessionTimeoutMins: 60 },
};

function merge(org) {
  const s = org.settings && typeof org.settings === "object" ? org.settings : {};
  return {
    ...DEFAULT_SETTINGS, ...s,
    orgName: org.name,
    timezone: "Asia/Kolkata", currency: "INR",
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(s.notifications ?? {}) },
    security: { ...DEFAULT_SETTINGS.security, ...(s.security ?? {}) },
  };
}

/** Effective settings of an organization (used by billing jobs too). */
export async function settingsFor(orgId, db = prisma) {
  const org = await db.organization.findUnique({ where: { id: orgId } });
  return merge(org);
}

export async function get(auth) {
  requireRole(auth, "owner", "manager");
  return settingsFor(auth.orgId);
}

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export async function update(auth, actorName, patch) {
  requireRole(auth, "owner");
  const current = await settingsFor(auth.orgId);
  const next = {
    ...current, ...patch,
    notifications: { ...current.notifications, ...(patch.notifications ?? {}) },
    security: { ...current.security, ...(patch.security ?? {}) },
  };
  const e = {};
  if (!next.orgName || next.orgName.trim().length < 2) e.orgName = "Display name is required";
  if (next.contactEmail && !isEmail(next.contactEmail)) e.contactEmail = "Enter a valid email";
  if (next.contactPhone && !isIndianPhone(next.contactPhone)) e.contactPhone = "Enter a 10-digit mobile number";
  if (next.gstin && !GSTIN.test(next.gstin.toUpperCase())) e.gstin = "Enter a valid 15-character GSTIN";
  if (!Number.isInteger(next.rentDueDay) || next.rentDueDay < 1 || next.rentDueDay > 28) e.rentDueDay = "Choose a day between 1 and 28";
  if (!Number.isInteger(next.lateFeeFlat) || next.lateFeeFlat < 0 || next.lateFeeFlat > 10000) e.lateFeeFlat = "Late fee must be between ₹0 (off) and ₹10,000";
  if (!Number.isInteger(next.lateFeeGraceDays) || next.lateFeeGraceDays < 0 || next.lateFeeGraceDays > 30) e.lateFeeGraceDays = "Grace period must be 0–30 days";
  if (Object.keys(e).length) throw invalid(e);

  const { orgName, timezone, currency, ...stored } = next;
  if (stored.gstin) stored.gstin = stored.gstin.toUpperCase();
  if (stored.contactPhone) stored.contactPhone = normalizePhone(stored.contactPhone);
  await prisma.$transaction(async (tx) => {
    await tx.organization.update({ where: { id: auth.orgId }, data: { name: orgName.trim(), settings: stored } });
    await logActivity(tx, auth, actorName, "settings", "Organization settings updated", null, "/owner/settings");
  });
  return settingsFor(auth.orgId);
}

// ── Plan ─────────────────────────────────────────────────────────────────────
/** The price, the owner's occupied beds per property, and what that comes to per month. */
export async function planUsage(auth) {
  requireRole(auth, "owner");
  const [properties, groups] = await Promise.all([
    prisma.property.findMany({ where: { orgId: auth.orgId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.bed.groupBy({ by: ["propertyId", "status"], where: { property: { orgId: auth.orgId } }, _count: true }),
  ]);
  const rows = properties.map((p) => {
    const mine = groups.filter((g) => g.propertyId === p.id);
    return {
      id: p.id, name: p.name,
      occupiedBeds: mine.find((g) => g.status === "occupied")?._count ?? 0,
      totalBeds: mine.reduce((sum, g) => sum + g._count, 0),
    };
  });
  const occupiedBeds = rows.reduce((sum, r) => sum + r.occupiedBeds, 0);
  return { pricing: PRICING, properties: rows, occupiedBeds, monthlyAmount: monthlyAmount(occupiedBeds) };
}
