import { prisma } from "../../config/prisma.js";
import { publicPhotos } from "./photos.service.js";
import { publicReviews } from "../reviews/review.view.js";
import { missingDetails, monthlyExtras, readDetails } from "./details.js";

/**
 * What anyone on the internet may read about a hostel. Built field by field, never
 * by spreading a database row, so a column added later cannot leak by accident.
 * It holds no resident, bed or internal ids, except random photo and review ids, which
 * only work while the page is published.
 * `preview`: photo links are short-lived signed ones, because public photo links
 * answer only once the page is published.
 */
export async function publicView(page, property, { preview = false } = {}) {
  const rooms = await prisma.room.findMany({
    where: { propertyId: property.id },
    select: { type: true, ac: true, attachedBath: true, rent: true, status: true, beds: { select: { status: true, updatedAt: true } } },
  });

  const groups = new Map();
  let changed = null;
  for (const r of rooms) {
    for (const b of r.beds) if (!changed || b.updatedAt > changed) changed = b.updatedAt;
    if (r.status !== "active") continue; // a room under maintenance takes no new residents
    const key = `${r.type}|${r.ac}|${r.attachedBath}`;
    const g = groups.get(key) ?? { type: r.type, ac: r.ac, attachedBath: r.attachedBath, rentFrom: r.rent, rentTo: r.rent, freeBeds: 0 };
    g.rentFrom = Math.min(g.rentFrom, r.rent);
    g.rentTo = Math.max(g.rentTo, r.rent);
    g.freeBeds += r.beds.filter((b) => b.status === "available").length;
    groups.set(key, g);
  }
  const ORDER = ["single", "double", "triple", "quad"];
  const roomTypes = [...groups.values()].sort((a, b) =>
    ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.rentFrom - b.rentFrom || Number(a.ac) - Number(b.ac));

  const details = readDetails(page.details);
  // A total is shown only when every usual charge has been answered; otherwise it would look complete and not be.
  const complete = missingDetails(details).length === 0;
  const extras = monthlyExtras(details);
  for (const g of roomTypes) if (complete) { g.totalFrom = g.rentFrom + extras; g.totalTo = g.rentTo + extras; }

  return {
    slug: page.slug,
    name: property.name,
    type: property.type,
    city: property.city,
    locality: property.locality,
    address: property.address,
    pincode: property.pincode,
    phone: property.phone,
    amenities: property.amenities,
    description: page.description,
    photos: await publicPhotos(property.id, { preview }),
    roomTypes,
    freeBeds: roomTypes.reduce((n, g) => n + g.freeBeds, 0),
    details,
    detailsUpdatedAt: page.detailsUpdatedAt?.toISOString(),
    hasAgreement: Boolean(page.agreementAt),
    // Absent while reviews are off, on this server or for this hostel.
    reviews: await publicReviews(page),
    // When a bed last changed, so visitors can judge how fresh the count is.
    bedsUpdatedAt: changed ? changed.toISOString() : undefined,
  };
}
