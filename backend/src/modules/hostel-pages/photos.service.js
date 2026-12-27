import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { prisma } from "../../config/prisma.js";
import { conflict, invalid, notFound } from "../../utils/ApiError.js";
import { requireRole, assertPropertyAccess } from "../../utils/scope.js";
import { requireStorage, storage } from "../../services/storage.js";

export const MAX_PHOTOS = 20;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const FORMATS = ["jpeg", "png", "webp"];
const SIZES = { small: { width: 640, quality: 74 }, large: { width: 1600, quality: 80 } };
const keyOf = (propertyId, id, size) => `public/property/${propertyId}/${id}-${size}.jpg`;

async function requireOwner(auth, propertyId) {
  requireRole(auth, "owner");
  await assertPropertyAccess(auth, propertyId);
}
// One photo change at a time per hostel, so positions stay 0..n-1 without gaps or ties.
const lockProperty = (tx, id) => tx.$queryRaw`SELECT "id" FROM "Property" WHERE "id" = ${id} FOR UPDATE`;
const photosOf = (db, propertyId) => db.propertyPhoto.findMany({ where: { propertyId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });

/**
 * Re-encodes a photo into the sizes we serve. This is what removes location and
 * camera data (sharp drops metadata unless told to keep it) and proves the bytes
 * really are an image. `rotate()` applies the phone's orientation before it is lost.
 */
export async function makeSizes(buffer) {
  try {
    const { format } = await sharp(buffer, { limitInputPixels: 50_000_000 }).metadata();
    if (!FORMATS.includes(format)) throw new Error(`unsupported format ${format}`);
    const out = {};
    for (const [size, { width, quality }] of Object.entries(SIZES)) {
      out[size] = await sharp(buffer, { limitInputPixels: 50_000_000 })
        .rotate().resize({ width, height: width, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" }).jpeg({ quality, mozjpeg: true }).toBuffer();
    }
    return out;
  } catch {
    throw invalid({ photo: "This file isn't a photo we can read. Use a JPG, PNG or WebP." });
  }
}

const ownerPhoto = async (p) => ({
  id: p.id, caption: p.caption, addedAt: p.createdAt.toISOString(),
  url: await storage().createDownloadUrl(keyOf(p.propertyId, p.id, "small"), "photo.jpg"),
});
const listFor = async (propertyId) => Promise.all((await photosOf(prisma, propertyId)).map(ownerPhoto));

export async function list(auth, propertyId) {
  await requireOwner(auth, propertyId);
  return listFor(propertyId);
}

const tooMany = () => conflict(`You can add up to ${MAX_PHOTOS} photos. Delete one first.`);

export async function add(auth, propertyId, body) {
  await requireOwner(auth, propertyId);
  requireStorage();
  if (!Buffer.isBuffer(body) || !body.length) throw invalid({ photo: "Choose a JPG, PNG or WebP photo" });
  if ((await prisma.propertyPhoto.count({ where: { propertyId } })) >= MAX_PHOTOS) throw tooMany(); // before the costly work
  const sizes = await makeSizes(body);
  const id = randomUUID();
  const removeFiles = () => Promise.all(Object.keys(SIZES).map((s) => storage().remove(keyOf(propertyId, id, s)).catch(() => {})));
  try {
    await Promise.all(Object.entries(sizes).map(([s, buf]) => storage().put(keyOf(propertyId, id, s), "image/jpeg", buf)));
    await prisma.$transaction(async (tx) => {
      await lockProperty(tx, propertyId);
      const position = await tx.propertyPhoto.count({ where: { propertyId } });
      if (position >= MAX_PHOTOS) throw tooMany();
      await tx.propertyPhoto.create({ data: { id, propertyId, position } });
    });
  } catch (err) {
    await removeFiles(); // never leave a file no row points at
    throw err;
  }
  return listFor(propertyId);
}

async function findOwn(propertyId, id) {
  const p = await prisma.propertyPhoto.findUnique({ where: { id } });
  if (!p || p.propertyId !== propertyId) throw notFound("Photo");
  return p;
}

export async function setCaption(auth, propertyId, id, caption) {
  await requireOwner(auth, propertyId);
  await findOwn(propertyId, id);
  await prisma.propertyPhoto.update({ where: { id }, data: { caption } });
  return listFor(propertyId);
}

/** `ids` is every photo in its new order; the first one is the cover. */
export async function reorder(auth, propertyId, ids) {
  await requireOwner(auth, propertyId);
  await prisma.$transaction(async (tx) => {
    await lockProperty(tx, propertyId);
    const current = (await photosOf(tx, propertyId)).map((p) => p.id);
    if (current.length !== ids.length || new Set(ids).size !== ids.length || !ids.every((id) => current.includes(id))) {
      throw conflict("The photos changed in the meantime. Reload the page and try again.");
    }
    for (const [position, id] of ids.entries()) await tx.propertyPhoto.update({ where: { id }, data: { position } });
  });
  return listFor(propertyId);
}

export async function remove(auth, propertyId, id) {
  await requireOwner(auth, propertyId);
  await findOwn(propertyId, id);
  try {
    for (const size of Object.keys(SIZES)) await storage().remove(keyOf(propertyId, id, size));
  } catch (err) {
    console.error(`Could not delete photo ${id}:`, err.message);
    throw conflict("The photo couldn't be deleted right now. Try again in a minute."); // the row stays, so it can be retried
  }
  await prisma.$transaction(async (tx) => {
    await lockProperty(tx, propertyId);
    await tx.propertyPhoto.deleteMany({ where: { id } });
    for (const [position, p] of (await photosOf(tx, propertyId)).entries()) {
      if (p.position !== position) await tx.propertyPhoto.update({ where: { id: p.id }, data: { position } });
    }
  });
  return listFor(propertyId);
}

/** Photos as the public page lists them. Paths are relative to the API's base URL. */
export async function publicPhotos(propertyId, { preview }) {
  const rows = await photosOf(prisma, propertyId);
  const link = (p, size) => (preview
    ? storage().createDownloadUrl(keyOf(propertyId, p.id, size), "photo.jpg")
    : `/public/photos/${p.id}/${size}.jpg`);
  return Promise.all(rows.map(async (p) => ({
    small: await link(p, "small"), large: await link(p, "large"), caption: p.caption, addedOn: p.createdAt.toISOString(),
  })));
}

/** Image bytes for visitors, only while the hostel's page is published. */
export async function publishedPhoto(id, size) {
  if (!Object.hasOwn(SIZES, size)) throw notFound("Photo");
  const p = await prisma.propertyPhoto.findUnique({
    where: { id }, select: { propertyId: true, property: { select: { status: true, hostelPage: { select: { published: true } } } } },
  });
  if (!p || p.property.status !== "active" || !p.property.hostelPage?.published) throw notFound("Photo");
  return storage().get(keyOf(p.propertyId, id, size));
}
