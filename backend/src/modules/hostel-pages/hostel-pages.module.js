import express, { Router } from "express";
import * as svc from "./hostel-pages.service.js";
import { detailsSchema } from "./details.js";
import * as photos from "./photos.service.js";
import { captionSchema, orderSchema, publishSchema, referralSchema, saveSchema } from "./hostel-pages.validation.js";
import { invalid } from "../../utils/ApiError.js";
import { sendPdf } from "./send-pdf.js";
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
routes.put("/:propertyId/details", validate(detailsSchema), asyncHandler(async (req, res) => ok(res, await svc.saveDetails(req.auth, req.params.propertyId, req.body, await actorName(req.auth)))));
routes.post("/:propertyId/publish", validate(publishSchema), asyncHandler(async (req, res) => ok(res, await svc.setPublished(req.auth, req.params.propertyId, req.body.published, await actorName(req.auth)))));
routes.put("/:propertyId/referral-reward", validate(referralSchema), asyncHandler(async (req, res) => ok(res, await svc.setReferralReward(req.auth, req.params.propertyId, req.body.amount, await actorName(req.auth)))));
routes.get("/:propertyId/preview", asyncHandler(async (req, res) => ok(res, await svc.preview(req.auth, req.params.propertyId))));
routes.get("/:propertyId/qr", asyncHandler(async (req, res) => {
  const png = await svc.qrPng(req.auth, req.params.propertyId);
  res.set({ "Content-Type": "image/png", "Content-Disposition": 'attachment; filename="hostel-page-qr.png"', "Cache-Control": "private, no-store" }).send(png);
}));

// The file itself is the request body, so an original photo only ever exists in memory.
const fileBody = (type, limit, field) => {
  const read = express.raw({ type, limit });
  return (req, res, next) => read(req, res, (err) =>
    next(err?.type === "entity.too.large" ? invalid({ [field]: `This file is larger than ${limit / 1024 / 1024} MB. Choose a smaller one.` }) : err));
};
const photoBody = fileBody(["image/jpeg", "image/png", "image/webp"], photos.MAX_PHOTO_BYTES, "photo");
const agreementBody = fileBody("application/pdf", svc.MAX_AGREEMENT_BYTES, "agreement");
routes.get("/:propertyId/agreement", asyncHandler(async (req, res) => { sendPdf(res, await svc.agreementFile(req.auth, req.params.propertyId), "private, no-store"); }));
routes.post("/:propertyId/agreement", agreementBody, asyncHandler(async (req, res) => ok(res, await svc.saveAgreement(req.auth, req.params.propertyId, req.body))));
routes.delete("/:propertyId/agreement", asyncHandler(async (req, res) => ok(res, await svc.removeAgreement(req.auth, req.params.propertyId))));
routes.get("/:propertyId/photos", asyncHandler(async (req, res) => ok(res, await photos.list(req.auth, req.params.propertyId))));
routes.post("/:propertyId/photos", photoBody, asyncHandler(async (req, res) => ok(res, await photos.add(req.auth, req.params.propertyId, req.body), 201)));
routes.put("/:propertyId/photos/order", validate(orderSchema), asyncHandler(async (req, res) => ok(res, await photos.reorder(req.auth, req.params.propertyId, req.body.ids))));
routes.patch("/:propertyId/photos/:photoId", validate(captionSchema), asyncHandler(async (req, res) => ok(res, await photos.setCaption(req.auth, req.params.propertyId, req.params.photoId, req.body.caption))));
routes.delete("/:propertyId/photos/:photoId", asyncHandler(async (req, res) => ok(res, await photos.remove(req.auth, req.params.propertyId, req.params.photoId))));

export const path = "/hostel-pages";
export { routes };
