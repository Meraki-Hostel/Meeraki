import { Router } from "express";
import * as svc from "./enquiry.service.js";
import { listSchema, manualSchema, statusSchema, summarySchema } from "./enquiry.validation.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { validate } from "../../middleware/validate.js";
import { actorName } from "../../utils/sideEffects.js";

// Staff side only. The public form posts to /public/hostels/:slug/enquiries.
export const routes = Router();
routes.use(authenticate);
routes.get("/", validate(listSchema, "query"), asyncHandler(async (req, res) => ok(res, await svc.list(req.auth, req.query))));
routes.get("/summary", validate(summarySchema, "query"), asyncHandler(async (req, res) => ok(res, await svc.summary(req.auth, req.query))));
routes.post("/", validate(manualSchema), asyncHandler(async (req, res) => ok(res, await svc.createManual(req.auth, req.body, await actorName(req.auth)), 201)));
routes.get("/:id/residents", asyncHandler(async (req, res) => ok(res, await svc.matches(req.auth, req.params.id))));
routes.patch("/:id", validate(statusSchema), asyncHandler(async (req, res) => ok(res, await svc.setStatus(req.auth, req.params.id, req.body, await actorName(req.auth)))));
routes.delete("/:id/reward", asyncHandler(async (req, res) => ok(res, await svc.cancelReward(req.auth, req.params.id, await actorName(req.auth)))));
routes.delete("/:id", asyncHandler(async (req, res) => ok(res, await svc.remove(req.auth, req.params.id, await actorName(req.auth)))));
export const path = "/enquiries";
