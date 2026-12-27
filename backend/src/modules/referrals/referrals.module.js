import { Router } from "express";
import { mine } from "./referral.service.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";

export const routes = Router();
routes.use(authenticate);
routes.get("/me", asyncHandler(async (req, res) => ok(res, await mine(req.auth))));
export const path = "/referrals";
