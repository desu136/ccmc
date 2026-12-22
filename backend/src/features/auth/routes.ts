import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireSameOrigin } from "../../middleware/csrf.js";
import { loginController, logoutController, meController } from "./controller.js";

export const authRouter = Router();

authRouter.post("/login", requireSameOrigin, loginController);
authRouter.post("/logout", requireSameOrigin, logoutController);
authRouter.get("/me", requireAuth(), meController);
