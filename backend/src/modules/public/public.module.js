import { Router } from "express";
import * as pages from "../hostel-pages/hostel-pages.service.js";
import { publishedPhoto } from "../hostel-pages/photos.service.js";
import { sendPdf } from "../hostel-pages/send-pdf.js";
import { ok } from "../../utils/respond.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { enquiryLimiter, publicLimiter, reportLimiter } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import { publicEnquirySchema } from "../enquiries/enquiry.validation.js";
import { reportSchema } from "../reviews/review.validation.js";
import { report } from "../reviews/review.reports.js";
import { createFromPage } from "../enquiries/enquiry.service.js";

// Everything under /public is open to the internet: no login, rate limited per IP.
const routes = Router();
// Photos come before the page limiter: one page loads many of them, and a whole
// campus can share one IP. The global limit still applies.
routes.get("/photos/:id/:size.jpg", asyncHandler(async (req, res) => {
  const image = await publishedPhoto(req.params.id, req.params.size);
  // helmet's default (same-origin) would stop the web app's domain from showing it.
  res.set({ "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600", "Cross-Origin-Resource-Policy": "cross-origin" }).send(image);
}));
routes.use(publicLimiter);
routes.get("/hostels/:slug", asyncHandler(async (req, res) => ok(res, await pages.publicPage(req.params.slug))));
routes.get("/hostels/:slug/agreement.pdf", asyncHandler(async (req, res) => { sendPdf(res, await pages.publicAgreement(req.params.slug), "public, max-age=300"); }));
routes.post("/hostels/:slug/enquiries", enquiryLimiter, validate(publicEnquirySchema), asyncHandler(async (req, res) => ok(res, await createFromPage(req.params.slug, req.body), 201)));
routes.post("/reviews/:id/report", reportLimiter, validate(reportSchema), asyncHandler(async (req, res) => ok(res, await report(req.params.id, req.body), 201)));

export const path = "/public";
export { routes };
