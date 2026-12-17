import { z } from "zod";

import { CATEGORIES, PRIORITIES } from "@/lib/store/types";

const prioritySchema = z.enum(["Low", "Medium", "High"]);
const categorySchema = z.enum(["Access", "Data", "Infrastructure", "Reporting", "Process"]);

const requestedBySchema = z
  .string()
  .trim()
  .max(80, "Keep the name under 80 characters.")
  .optional()
  .transform((value) => (value ? value : undefined));

const dueDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const createRequestSchema = z.object({
  title: z
    .string({ required_error: "Title is required." })
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(120, "Title must be 120 characters or fewer."),
  description: z
    .string({ required_error: "Description is required." })
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(2000, "Description must be 2000 characters or fewer."),
  priority: prioritySchema.default("Medium"),
  category: categorySchema.default("Process"),
  requestedBy: requestedBySchema,
  dueDate: dueDateSchema,
});

export const decisionSchema = z.object({
  comment: z
    .string()
    .trim()
    .max(500, "Comment must be 500 characters or fewer.")
    .optional(),
});

export const rejectSchema = z.object({
  comment: z
    .string({ required_error: "Say why you are rejecting it." })
    .trim()
    .min(10, "Give the creator at least 10 characters of reason.")
    .max(500, "Comment must be 500 characters or fewer."),
});

export const listQuerySchema = z.object({
  status: z
    .enum(["Draft", "Submitted", "Approved", "Rejected", "Cancelled"])
    .optional(),
});

export const parseRequestSchema = z.object({
  text: z
    .string({ required_error: "Text is required." })
    .trim()
    .min(10, "Give at least 10 characters of context.")
    .max(2000, "Text must be 2000 characters or fewer."),
});

export const extractedRequestSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  priority: prioritySchema.default("Medium"),
  category: categorySchema.default("Process"),
  requestedBy: requestedBySchema,
  dueDate: dueDateSchema,
});

export { CATEGORIES, PRIORITIES };

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type DecisionInput = z.infer<typeof decisionSchema>;

/** Formats a ZodError into a field -> message map for the API response. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const output: Record<string, string> = {};

  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!output[key]) {
      output[key] = issue.message;
    }
  }

  return output;
}
