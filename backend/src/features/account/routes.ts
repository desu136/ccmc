import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireSameOrigin } from "../../middleware/csrf.js";
import {
  changePasswordController,
  getProfileController,
  updateProfileController,
} from "./controller.js";

export const accountRouter = Router();

accountRouter.get("/profile", requireAuth("account:manage"), getProfileController);
accountRouter.patch(
  "/profile",
  requireSameOrigin,
  requireAuth("account:manage"),
  updateProfileController,
);
accountRouter.post(
  "/password",
  requireSameOrigin,
  requireAuth("account:manage"),
  changePasswordController,
);
