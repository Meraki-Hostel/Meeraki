import { z } from "zod";

// Lowercase words joined by single hyphens: safe in a URL and readable on a poster.
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const saveSchema = z.object({
  slug: z.string().trim().toLowerCase()
    .min(3, "Use at least 3 characters").max(60, "Use at most 60 characters")
    .regex(SLUG, "Use small letters, numbers and single hyphens only"),
  description: z.string().trim().max(2000, "Keep the description under 2,000 characters").default(""),
});
export const captionSchema = z.object({ caption: z.string().trim().max(120, "Keep the caption under 120 characters") });
export const orderSchema = z.object({ ids: z.array(z.string()).min(1).max(100) });
export const referralSchema = z.object({ amount: z.coerce.number().int("Use whole rupees").min(0, "Use 0 to turn it off").max(50000, "Use at most ₹50,000") });
export const publishSchema = z.object({ published: z.boolean() });
