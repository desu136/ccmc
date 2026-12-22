import type { Request, Response } from "express";
import { getDb } from "../../db/prisma.js";
import { changeOwnerPassword, getOwnerProfile, updateOwnerProfile } from "./service.js";

export async function getProfileController(req: Request, res: Response): Promise<void> {
  const profile = await getOwnerProfile(getDb(), req.auth!);
  res.status(200).json(profile);
}

export async function updateProfileController(req: Request, res: Response): Promise<void> {
  const body = typeof req.body === "object" && req.body !== null ? req.body : {};
  const profile = await updateOwnerProfile(getDb(), req.auth!, {
    fullName: "fullName" in body && typeof body.fullName === "string" ? body.fullName : "",
    email: "email" in body && typeof body.email === "string" ? body.email : "",
    phone: "phone" in body && typeof body.phone === "string" ? body.phone : undefined,
  });
  res.status(200).json(profile);
}

export async function changePasswordController(req: Request, res: Response): Promise<void> {
  const body = typeof req.body === "object" && req.body !== null ? req.body : {};
  const result = await changeOwnerPassword(getDb(), req.auth!, {
    currentPassword:
      "currentPassword" in body && typeof body.currentPassword === "string"
        ? body.currentPassword
        : "",
    newPassword:
      "newPassword" in body && typeof body.newPassword === "string" ? body.newPassword : "",
    confirmPassword:
      "confirmPassword" in body && typeof body.confirmPassword === "string"
        ? body.confirmPassword
        : "",
  });
  res.status(200).json(result);
}
