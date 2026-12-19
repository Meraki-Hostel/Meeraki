import { Router } from "express";
import * as svc from "./account.service.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";

// The signed-in user's own account. Only the deletion request lives here; profile
// and password changes are under /auth.
const r = Router();
r.use(authenticate);
r.post("/deletion-request", asyncHandler(async (req, res) => {
  const out = await svc.requestDeletion(req.auth);
  ok(res, out, out.alreadyRequested ? 200 : 201);
}));

export const path = "/account";
export const routes = r;
