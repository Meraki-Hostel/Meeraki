import QRCode from "qrcode";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { conflict, invalid, notFound } from "../../utils/ApiError.js";
import { requireRole, assertPropertyAccess } from "../../utils/scope.js";
import { logActivity } from "../../utils/sideEffects.js";
import { publicView } from "./public-view.js";
import { missingDetails, readDetails } from "./details.js";
import { requireStorage, storage } from "../../services/storage.js";

export const pageUrl = (slug) => `${env.appUrl}/hostel/${slug}`;

/** "Lotus Residency", "Lucknow" → "lotus-residency-lucknow" */
export function suggestSlug(name, city = "") {
  const words = `${name} ${city}`.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const slug = words.join("-").slice(0, 50).replace(/-+$/, "");
  return slug.length >= 3 ? slug : `hostel-${slug || "page"}`;
}

const ownerView = (property, page) => ({
  propertyId: property.id,
  propertyName: property.name,
  propertyStatus: property.status,
  slug: page?.slug ?? suggestSlug(property.name, property.city),
  description: page?.description ?? "",
  published: page?.published ?? false,
  publishedAt: page?.publishedAt?.toISOString(),
  details: readDetails(page?.details),
  detailsUpdatedAt: page?.detailsUpdatedAt?.toISOString(),
  /** What still has to be filled in before the page can be published. */
  missing: missingDetails(readDetails(page?.details)),
  hasAgreement: Boolean(page?.agreementAt),
  /** Rupees off a resident's rent per friend who moves in. 0 = off. */
  referralReward: page?.referralReward ?? 0,
  /** False until the owner saves the page for the first time. */
  saved: Boolean(page),
  url: page ? pageUrl(page.slug) : undefined,
});

async function load(auth, propertyId) {
  requireRole(auth, "owner");
  await assertPropertyAccess(auth, propertyId);
  const property = await prisma.property.findUnique({ where: { id: propertyId }, include: { hostelPage: true } });
  const { hostelPage: page, ...rest } = property;
  return { property: rest, page };
}
const requirePage = (page) => { if (!page) throw conflict("Save the page first."); return page; };

function requireComplete(details) {
  const missing = missingDetails(details);
  if (missing.length) throw conflict(`Visitors need the full price list. Still missing: ${missing.join(", ")}.`);
}

export async function get(auth, propertyId) {
  const { property, page } = await load(auth, propertyId);
  return ownerView(property, page);
}

export async function save(auth, propertyId, input, actorName) {
  const { property } = await load(auth, propertyId);
  try {
    const page = await prisma.$transaction(async (tx) => {
      const row = await tx.hostelPage.upsert({ where: { propertyId }, create: { propertyId, ...input }, update: input });
      await logActivity(tx, auth, actorName, "property", `Public page updated: ${property.name}`, propertyId, `/owner/properties/${propertyId}?tab=page`);
      return row;
    });
    return ownerView(property, page);
  } catch (err) {
    if (err?.code === "P2002") throw invalid({ slug: "Another hostel already uses this link. Try adding your area or city." });
    throw err;
  }
}

/** Price list, deposit rules and the parents section. May be saved half-filled until the page is public. */
export async function saveDetails(auth, propertyId, details, actorName) {
  const { property, page } = await load(auth, propertyId);
  if (requirePage(page).published) requireComplete(details);
  const row = await prisma.$transaction(async (tx) => {
    const r = await tx.hostelPage.update({ where: { propertyId }, data: { details, detailsUpdatedAt: new Date() } });
    await logActivity(tx, auth, actorName, "property", `Public price list and rules updated: ${property.name}`, propertyId, `/owner/properties/${propertyId}?tab=page`);
    return r;
  });
  return ownerView(property, row);
}

/** What a resident gets for bringing a friend. Friends who already asked keep the amount promised then. */
export async function setReferralReward(auth, propertyId, amount, actorName) {
  const { property, page } = await load(auth, propertyId);
  requirePage(page);
  const row = await prisma.$transaction(async (tx) => {
    const r = await tx.hostelPage.update({ where: { propertyId }, data: { referralReward: amount } });
    await logActivity(tx, auth, actorName, "property", amount ? `Referral reward set to ₹${amount.toLocaleString("en-IN")}: ${property.name}` : `Referral rewards turned off: ${property.name}`, propertyId, `/owner/properties/${propertyId}?tab=page`);
    return r;
  });
  return ownerView(property, row);
}

export const MAX_AGREEMENT_BYTES = 5 * 1024 * 1024;
const agreementKey = (propertyId) => `public/property/${propertyId}/agreement.pdf`;

/** A blank sample of the agreement residents sign. Replaces the previous one. */
export async function saveAgreement(auth, propertyId, body) {
  const { property, page } = await load(auth, propertyId);
  requirePage(page);
  requireStorage();
  if (!Buffer.isBuffer(body) || body.subarray(0, 5).toString("latin1") !== "%PDF-") throw invalid({ agreement: "Choose a PDF file" });
  await storage().put(agreementKey(propertyId), "application/pdf", body);
  return ownerView(property, await prisma.hostelPage.update({ where: { propertyId }, data: { agreementAt: new Date() } }));
}

export async function removeAgreement(auth, propertyId) {
  const { property, page } = await load(auth, propertyId);
  if (!requirePage(page).agreementAt) return ownerView(property, page);
  // Hidden first: if storage then refuses, nobody can open the file, and the next upload overwrites it.
  const row = await prisma.hostelPage.update({ where: { propertyId }, data: { agreementAt: null } });
  await storage().remove(agreementKey(propertyId)).catch((err) => console.error(`Could not delete agreement of ${propertyId}:`, err.message));
  return ownerView(property, row);
}

export async function agreementFile(auth, propertyId) {
  const { page } = await load(auth, propertyId);
  if (!page?.agreementAt) throw notFound("Agreement");
  return storage().get(agreementKey(propertyId));
}
export async function publicAgreement(slug) {
  const page = await findPublished(slug);
  if (!page.agreementAt) throw notFound("Agreement");
  return storage().get(agreementKey(page.propertyId));
}

export async function setPublished(auth, propertyId, published, actorName) {
  const { property, page } = await load(auth, propertyId);
  requirePage(page);
  if (page.published === published) return ownerView(property, page);
  if (published && property.status !== "active") throw conflict("Set the property to Active before publishing its page.");
  if (published) requireComplete(readDetails(page.details));
  const row = await prisma.$transaction(async (tx) => {
    const r = await tx.hostelPage.update({
      where: { propertyId }, data: { published, publishedAt: published ? new Date() : null },
    });
    await logActivity(tx, auth, actorName, "property", `Public page ${published ? "published" : "taken down"}: ${property.name}`, propertyId, `/owner/properties/${propertyId}?tab=page`);
    return r;
  });
  return ownerView(property, row);
}

/** The page as visitors will see it, before or after publishing. */
export async function preview(auth, propertyId) {
  const { property, page } = await load(auth, propertyId);
  return publicView(requirePage(page), property, { preview: true });
}

/** PNG for the gate and posters. `src=qr` lets the page tell scans from other visits. */
export async function qrPng(auth, propertyId) {
  const { page } = await load(auth, propertyId);
  return QRCode.toBuffer(`${pageUrl(requirePage(page).slug)}?src=qr`, { type: "png", width: 1024, margin: 4, errorCorrectionLevel: "M" });
}

/** Public read. Unknown, unpublished and switched-off hostels all look the same. */
export async function findPublished(slug) {
  const page = await prisma.hostelPage.findUnique({ where: { slug: String(slug).toLowerCase() }, include: { property: true } });
  if (!page?.published || page.property.status !== "active") throw notFound("Hostel page");
  return page;
}
export async function publicPage(slug) {
  const { property, ...page } = await findPublished(slug);
  return publicView(page, property);
}
