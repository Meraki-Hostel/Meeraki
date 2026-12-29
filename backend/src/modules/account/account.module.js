import { Router } from "express";
import * as svc from "./account.service.js";
import { exportOrganization } from "./account.export.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { exportLimiter } from "../../middleware/rateLimit.js";

// The signed-in user's own account: the deletion request, and the owner's
// download of all organization data. Profile and password changes are under /auth.
const r = Router();
r.use(authenticate);
r.post("/deletion-request", asyncHandler(async (req, res) => {
  const out = await svc.requestDeletion(req.auth);
  ok(res, out, out.alreadyRequested ? 200 : 201);
}));
r.get("/export", exportLimiter, asyncHandler(async (req, res) => {
  const { fileName, content } = await exportOrganization(req.auth);
  res.set({ "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${fileName}"`, "Cache-Control": "private, no-store" });
  res.send(content);
}));

export const path = "/account";
export const routes = r;
