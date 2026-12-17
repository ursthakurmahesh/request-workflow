import { z } from "zod";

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
});

export const decisionSchema = z.object({
  comment: z
    .string()
    .trim()
    .max(500, "Comment must be 500 characters or fewer.")
    .optional(),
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
});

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
