import { Router } from "express";
import * as pages from "../hostel-pages/hostel-pages.service.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { publicLimiter } from "../../middleware/rateLimit.js";

// Everything under /public is open to the internet: no login, rate limited per IP.
const routes = Router();
routes.use(publicLimiter);
routes.get("/hostels/:slug", asyncHandler(async (req, res) => ok(res, await pages.publicPage(req.params.slug))));

export const path = "/public";
export { routes };
