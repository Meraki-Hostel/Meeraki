import { z } from "zod";
import { isIndianPhone, normalizePhone } from "../../utils/validators.js";

// The price list, deposit rules and parents section of a public hostel page,
// stored as one JSON value. Everything is optional while the page is a draft;
// `missingDetails` says what is still needed before it can be published.

/** Charges students are most often surprised by. Each must be answered before publishing. */
export const USUAL_CHARGES = ["electricity", "food", "laundry", "maintenance"];

const text = (max) => z.string().trim().max(max, `Keep this under ${max} characters`).default("");
const rupees = z.number().int("Use whole rupees").min(0, "Use 0 or more").max(1_000_000, "This amount looks too high");

// included = part of the rent · monthly = everyone pays it every month · metered = depends on use
// optional = only for those who want it · one_time = paid once · not_offered = the hostel doesn't have it
const NEEDS_AMOUNT = ["monthly", "optional", "one_time"];
const charge = z.object({
  item: z.enum([...USUAL_CHARGES, "other"]),
  label: text(60),
  kind: z.enum(["included", "monthly", "metered", "optional", "one_time", "not_offered"]),
  amount: rupees.optional(),
  note: text(200),
}).superRefine((c, ctx) => {
  const fail = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
  if (c.item === "other" && !c.label) fail("label", "Say what this charge is for");
  if (NEEDS_AMOUNT.includes(c.kind) && !c.amount) fail("amount", "Enter the amount");
  if (c.kind === "metered" && !c.note) fail("note", "Say how it is worked out, for example ₹9 per unit");
}).transform((c) => ({ ...c, amount: NEEDS_AMOUNT.includes(c.kind) ? c.amount : undefined, label: c.item === "other" ? c.label : "" }));

// Stored as the 10 digits only, however it was typed.
const phone = z.string().trim().default("").refine((v) => !v || isIndianPhone(v), "Enter a valid 10-digit mobile number").transform((v) => (v ? normalizePhone(v) : ""));

export const detailsSchema = z.object({
  charges: z.array(charge).max(20).default([])
    .refine((list) => USUAL_CHARGES.every((i) => list.filter((c) => c.item === i).length <= 1), "List each charge once"),
  depositAmount: rupees.optional(), // 0 = no deposit
  depositRule: text(600),
  noticeDays: z.number().int().min(0).max(180, "Use 180 days or fewer").optional(),
  wardenName: text(80),
  wardenPhone: phone,
  entryTimings: text(200),
  safety: z.array(z.string().trim().min(1).max(120)).max(15).default([]),
  foodMenu: text(1500),
  licenceNumber: text(80),
});

/** Stored details in the current shape, so older or empty rows always read cleanly. */
export function readDetails(stored) {
  const r = detailsSchema.safeParse(stored ?? {});
  return r.success ? r.data : detailsSchema.parse({});
}

export function missingDetails(d) {
  const missing = USUAL_CHARGES.filter((i) => !d.charges.some((c) => c.item === i));
  if (d.depositAmount === undefined) missing.push("deposit amount");
  else if (d.depositAmount > 0 && !d.depositRule) missing.push("deposit refund rule");
  if (d.noticeDays === undefined) missing.push("notice period");
  return missing;
}

/** What every resident pays each month on top of rent. Metered charges can't be added up in advance. */
export const monthlyExtras = (d) => d.charges.filter((c) => c.kind === "monthly").reduce((n, c) => n + c.amount, 0);
