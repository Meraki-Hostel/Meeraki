// Puts a hostel's own title, description and text into the app's index.html, so
// WhatsApp, Facebook and Google see the hostel without running JavaScript.
// Pure functions only: tested with `npm test`, used by ../edge-functions/hostel-page.js.

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

const KIND = { boys: 'Boys hostel', girls: 'Girls hostel', coed: 'Co-ed hostel' };
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

export function summary(hostel) {
  const rents = hostel.roomTypes.map((r) => r.rentFrom);
  return [
    `${KIND[hostel.type] ?? 'Hostel'} in ${hostel.locality}, ${hostel.city}.`,
    rents.length ? `Rent from ${inr(Math.min(...rents))} per bed a month.` : '',
    hostel.freeBeds > 0 ? `${hostel.freeBeds} ${hostel.freeBeds === 1 ? 'bed' : 'beds'} free.` : '',
  ].filter(Boolean).join(' ');
}

/** `html` is the built index.html; `pageUrl` is the clean public address of this page; photo links are paths on `apiUrl`. */
export function renderHostelHtml(html, hostel, pageUrl, apiUrl) {
  const cover = hostel.photos?.[0]?.large;
  const title = escapeHtml(`${hostel.name}, ${hostel.locality}, ${hostel.city}`);
  const description = escapeHtml(summary(hostel));
  const url = escapeHtml(pageUrl);
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    ...(cover ? [`<meta property="og:image" content="${escapeHtml(apiUrl + cover)}" />`, '<meta name="twitter:card" content="summary_large_image" />'] : []),
  ].join('\n    ');
  // React replaces this text as soon as the app starts.
  const body = `<main><h1>${escapeHtml(hostel.name)}</h1><p>${description}</p><p>${escapeHtml(hostel.address)}</p><p>${escapeHtml(hostel.description)}</p></main>`;
  // Replacement functions, not strings: hostel text may contain "$&", which String.replace would expand.
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta name="description"[^>]*>/i, '')
    .replace('</head>', () => `  ${head}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
}
