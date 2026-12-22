import { z } from "zod";
import type { MembershipRole } from "./enums.js";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Enter a valid email address")
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Password is required").max(256),
});

export type LoginInput = z.infer<typeof loginSchema>;

export interface SessionUserDto {
  user: {
    id: string;
    fullName: string;
    email: string;
  };
  cafeteria: {
    id: string;
    name: string;
    timezone: string;
    currencyCode: string;
  };
  role: MembershipRole;
}

export interface LoginResponse {
  ok: true;
  redirectTo: string;
}

export interface LogoutResponse {
  ok: true;
}
