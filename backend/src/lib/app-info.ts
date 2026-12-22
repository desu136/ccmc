import { z } from "zod";

export const APP_TITLE = "Cafeteria Meal Management";

const healthPayloadSchema = z.object({
  status: z.literal("ok"),
  app: z.string().min(1),
});

export type HealthPayload = z.infer<typeof healthPayloadSchema>;

/** Returns a validated health check payload for readiness checks. */
export function getHealthPayload(): HealthPayload {
  return healthPayloadSchema.parse({
    status: "ok",
    app: APP_TITLE,
  });
}
