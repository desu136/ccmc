import { z } from "zod";

export const recordMealSchema = z.object({
  studentId: z.string().uuid("Invalid student ID."),
  mealTypeId: z.coerce.number().int().positive("Select a valid meal type."),
});

export type RecordMealInput = z.infer<typeof recordMealSchema>;
