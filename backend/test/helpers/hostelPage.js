/** Answers to everything a hostel must fill in before its public page can go live. */
export const fullDetails = (extra = {}) => ({
  charges: [
    { item: "electricity", kind: "metered", note: "₹9 per unit, room meter" },
    { item: "food", kind: "monthly", amount: 3000 },
    { item: "laundry", kind: "optional", amount: 500 },
    { item: "maintenance", kind: "included" },
  ],
  depositAmount: 9500, depositRule: "Returned within 15 days of leaving, less any damage.", noticeDays: 30, ...extra,
});

/** Saves, completes and publishes a hostel's page as its owner. */
export async function publishPage(owner, propertyId, { slug = "hostel-a", description = "Near the metro.", details = fullDetails() } = {}) {
  for (const r of [
    await owner.put(`/hostel-pages/${propertyId}`, { slug, description }),
    await owner.put(`/hostel-pages/${propertyId}/details`, details),
    await owner.post(`/hostel-pages/${propertyId}/publish`, { published: true }),
  ]) if (r.status !== 200) throw new Error(`publishPage failed: ${r.status} ${JSON.stringify(r.body.error)}`);
}
