import { z } from "zod";

export const reviewSchema = z.object({
  rating: z.coerce.number().int("Choose 1 to 5 stars").min(1, "Choose 1 to 5 stars").max(5, "Choose 1 to 5 stars"),
  comment: z.string().trim().min(20, "Write at least 20 characters").max(1500, "Keep it under 1,500 characters"),
});
export const switchSchema = z.object({ on: z.boolean() });
export const replySchema = z.object({ reply: z.string().trim().max(1000, "Keep the reply under 1,000 characters") });
export const reportSchema = z.object({
  reason: z.enum(["abusive", "false_claim", "private_details", "other"], { errorMap: () => ({ message: "Choose a reason" }) }),
  details: z.string().trim().max(1000, "Keep it under 1,000 characters").default(""),
});
