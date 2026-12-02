import { Router } from "express";
import validate from "../../middleware/validate.middleware";
import { authController } from "./auth.controller";

import { loginSchema, signupSchema } from "./auth.validation";

const router = Router();

// /api/v1/auth

router.post("/signup", validate(signupSchema), authController.signup);

router.post("/login", validate(loginSchema), authController.login);

export const authRoute = router;