import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { mailEnabled, sendMail } from "../services/mail.js";

const WEEK = 7 * 864e5;
const MAX_ITEMS = 15;

const dayFmt = () => new Intl.DateTimeFormat("en-IN", { timeZone: env.timezone, day: "numeric", month: "short" });

/** The email for one person. Exported for tests. */
export function digestEmail(user, items) {
  const fmt = dayFmt();
  const n = items.length;
  const lines = items.slice(0, MAX_ITEMS).map((i) => `- ${i.title} (${fmt.format(i.createdAt)})\n  ${i.body}`);
  if (n > MAX_ITEMS) lines.push(`…and ${n - MAX_ITEMS} more.`);
  return {
    to: user.email,
    subject: `You have ${n} unread update${n === 1 ? "" : "s"} on StayPookie`,
    text: [
      `Hi ${user.name},`,
      "",
      `Here's what you haven't read in the last 7 days:`,
      "",
      ...lines,
      "",
      `Open StayPookie to see them: ${env.appUrl}/notifications`,
      "",
      "You get this email once a week because Email digest is on. You can turn it off on your Profile page.",
    ].join("\n"),
  };
}

/**
 * Weekly email of each user's unread notifications from the last 7 days.
 * Only users with the Email digest switch on, who are not disabled and have
 * something unread. One failed address doesn't stop the rest.
 */
export async function sendWeeklyDigest(now = new Date()) {
  if (!mailEnabled()) return { sent: 0, skipped: "email is not set up (MAIL_MODE=disabled)" };

  const unread = await prisma.notification.findMany({
    where: { read: false, createdAt: { gte: new Date(now.getTime() - WEEK), lte: now } },
    orderBy: { createdAt: "desc" },
    select: { recipientUserId: true, title: true, body: true, createdAt: true },
  });
  if (!unread.length) return { sent: 0, failed: 0 };

  const byUser = new Map();
  for (const n of unread) {
    if (!byUser.has(n.recipientUserId)) byUser.set(n.recipientUserId, []);
    byUser.get(n.recipientUserId).push(n);
  }
  const users = await prisma.user.findMany({
    where: { id: { in: [...byUser.keys()] }, disabledAt: null },
    select: { id: true, name: true, email: true, preferences: true },
  });

  let sent = 0;
  let failed = 0;
  for (const u of users) {
    if (u.preferences?.emailDigest !== true) continue;
    try {
      await sendMail(digestEmail(u, byUser.get(u.id)));
      sent++;
    } catch (err) {
      failed++;
      console.error(`Digest email to user ${u.id} failed:`, err.message);
    }
  }
  return { sent, failed };
}
