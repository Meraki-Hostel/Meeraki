import { z } from "zod";
import { isIndianPhone, normalizePhone } from "../../utils/validators.js";

export const SOURCES = ["page", "qr", "referral", "walk_in", "phone"];
export const STATUSES = ["new", "contacted", "visited", "moved_in", "not_interested"];

const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, "Choose a month");
const person = {
  name: z.string({ required_error: "Enter your name" }).trim().min(2, "Enter your name").max(80, "Keep the name under 80 characters"),
  phone: z.string({ required_error: "Enter a 10-digit mobile number" }).max(20, "Enter a 10-digit mobile number")
    .refine(isIndianPhone, "Enter a 10-digit mobile number").transform(normalizePhone),
  filledBy: z.enum(["adult", "parent"], { errorMap: () => ({ message: "Choose who is asking" }) }),
  moveInMonth: month.optional(),
  budget: z.coerce.number().int("Use whole rupees").min(500, "Enter a monthly amount in rupees").max(200000, "Enter a monthly amount in rupees").optional(),
};

export const publicEnquirySchema = z.object({
  ...person,
  source: z.enum(["page", "qr"]).catch("page"),
  // A resident's personal code, from the link they shared.
  ref: z.string().max(40).optional().catch(undefined),
  // Hidden from people; only form-filling bots put something here.
  website: z.string().max(500).optional(),
});
export const manualSchema = z.object({
  ...person, filledBy: person.filledBy.default("adult"),
  source: z.enum(["walk_in", "phone"], { errorMap: () => ({ message: "Choose walk-in or phone call" }) }),
  propertyId: z.string().optional(),
});
export const listSchema = z.object({ propertyId: z.string().optional(), status: z.enum(STATUSES).optional(), month: month.optional() });
export const summarySchema = z.object({ propertyId: z.string().optional(), month });
export const statusSchema = z.object({ status: z.enum(STATUSES), studentId: z.string().optional() });
