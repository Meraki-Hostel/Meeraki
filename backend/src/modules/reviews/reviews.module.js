import { Router } from "express";
import * as svc from "./review.service.js";
import { replySchema, reviewSchema, switchSchema } from "./review.validation.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { validate } from "../../middleware/validate.js";
import { actorName } from "../../utils/sideEffects.js";

// Reading is part of the public page (/public/hostels/:slug); reporting is /public/reviews/:id/report.
export const routes = Router();
routes.use(authenticate);
routes.get("/me", asyncHandler(async (req, res) => ok(res, await svc.mine(req.auth))));
routes.put("/me", validate(reviewSchema), asyncHandler(async (req, res) => ok(res, await svc.save(req.auth, req.body))));
routes.delete("/me", asyncHandler(async (req, res) => ok(res, await svc.remove(req.auth))));
routes.get("/property/:propertyId", asyncHandler(async (req, res) => ok(res, await svc.forOwner(req.auth, req.params.propertyId))));
routes.put("/property/:propertyId", validate(switchSchema), asyncHandler(async (req, res) => ok(res, await svc.turn(req.auth, req.params.propertyId, req.body.on, await actorName(req.auth)))));
routes.put("/:id/reply", validate(replySchema), asyncHandler(async (req, res) => ok(res, await svc.reply(req.auth, req.params.id, req.body.reply, await actorName(req.auth)))));
export const path = "/reviews";
