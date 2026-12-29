import { Router } from "express";
import * as svc from "./hostel-pages.service.js";
import { publishSchema, saveSchema } from "./hostel-pages.validation.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { actorName } from "../../utils/sideEffects.js";
import { authenticate } from "../../middleware/authenticate.js";
import { validate } from "../../middleware/validate.js";

// The owner's side of the public hostel page. Visitors use /public (modules/public).
const routes = Router();
routes.use(authenticate);
routes.get("/:propertyId", asyncHandler(async (req, res) => ok(res, await svc.get(req.auth, req.params.propertyId))));
routes.put("/:propertyId", validate(saveSchema), asyncHandler(async (req, res) => ok(res, await svc.save(req.auth, req.params.propertyId, req.body, await actorName(req.auth)))));
routes.post("/:propertyId/publish", validate(publishSchema), asyncHandler(async (req, res) => ok(res, await svc.setPublished(req.auth, req.params.propertyId, req.body.published, await actorName(req.auth)))));
routes.get("/:propertyId/preview", asyncHandler(async (req, res) => ok(res, await svc.preview(req.auth, req.params.propertyId))));
routes.get("/:propertyId/qr", asyncHandler(async (req, res) => {
  const png = await svc.qrPng(req.auth, req.params.propertyId);
  res.set({ "Content-Type": "image/png", "Content-Disposition": 'attachment; filename="hostel-page-qr.png"', "Cache-Control": "private, no-store" }).send(png);
}));

export const path = "/hostel-pages";
export { routes };
