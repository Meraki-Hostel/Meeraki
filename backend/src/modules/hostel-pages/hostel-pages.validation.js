import { z } from "zod";

// Lowercase words joined by single hyphens: safe in a URL and readable on a poster.
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const saveSchema = z.object({
  slug: z.string().trim().toLowerCase()
    .min(3, "Use at least 3 characters").max(60, "Use at most 60 characters")
    .regex(SLUG, "Use small letters, numbers and single hyphens only"),
  description: z.string().trim().max(2000, "Keep the description under 2,000 characters").default(""),
});
export const publishSchema = z.object({ published: z.boolean() });
