import QRCode from "qrcode";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { conflict, invalid, notFound } from "../../utils/ApiError.js";
import { requireRole, assertPropertyAccess } from "../../utils/scope.js";
import { logActivity } from "../../utils/sideEffects.js";
import { publicView } from "./public-view.js";

const pageUrl = (slug) => `${env.appUrl}/hostel/${slug}`;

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

export async function setPublished(auth, propertyId, published, actorName) {
  const { property, page } = await load(auth, propertyId);
  requirePage(page);
  if (page.published === published) return ownerView(property, page);
  if (published && property.status !== "active") throw conflict("Set the property to Active before publishing its page.");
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
