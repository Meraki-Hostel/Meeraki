import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderHostelHtml, summary } from '../lib/hostel-html.mjs';
import handler, { config } from '../edge-functions/hostel-page.js';

const INDEX = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const hostel = (extra = {}) => ({
  slug: 'lotus', name: 'Lotus Residency', type: 'girls', city: 'Lucknow', locality: 'Mahanagar', address: '12 Mandir Marg', pincode: '226006',
  phone: '9415023401', amenities: [], description: 'Quiet study hours.', freeBeds: 3,
  roomTypes: [{ type: 'double', ac: false, attachedBath: false, rentFrom: 9500, rentTo: 9500, freeBeds: 3 }], ...extra,
});

test('the hostel title, summary and link replace the app defaults', () => {
  const html = renderHostelHtml(INDEX, hostel(), 'https://app.example.com/hostel/lotus');
  assert.match(html, /<title>Lotus Residency, Mahanagar, Lucknow<\/title>/);
  assert.equal(html.match(/<title>/g).length, 1);
  assert.equal(html.match(/name="description"/g).length, 1);
  assert.match(html, /og:description" content="Girls hostel in Mahanagar, Lucknow\. Rent from ₹9,500 per bed a month\. 3 beds free\."/);
  assert.match(html, /rel="canonical" href="https:\/\/app\.example\.com\/hostel\/lotus"/);
  assert.match(html, /<div id="root"><main><h1>Lotus Residency<\/h1>/);
  assert.match(html, /src="\/src\/main\.tsx"/, 'the app still loads');
});

test('the cover photo is the preview image, and there is none without photos', () => {
  const html = renderHostelHtml(INDEX, hostel({ photos: [{ large: '/public/photos/1/large.jpg' }] }), 'https://x.test/hostel/a', 'https://api.example.com/api/v1');
  assert.match(html, /og:image" content="https:\/\/api\.example\.com\/api\/v1\/public\/photos\/1\/large\.jpg"/);
  assert.ok(!renderHostelHtml(INDEX, hostel({ photos: [] }), 'https://x.test/hostel/a', 'https://a.test').includes('og:image'));
});

test('text written by an owner cannot inject HTML or break the page', () => {
  const html = renderHostelHtml(INDEX, hostel({ name: '"><script>alert(1)</script>', description: "$& $' <img src=x onerror=1>" }), 'https://x.test/hostel/a');
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('$&amp; $&#39;'));
});

test('no free beds and no rooms leave those sentences out', () => {
  assert.equal(summary(hostel({ freeBeds: 0, roomTypes: [] })), 'Girls hostel in Mahanagar, Lucknow.');
});

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; delete globalThis.Netlify; });
const run = async (api, path = '/hostel/lotus') => {
  globalThis.Netlify = { env: { get: () => 'https://api.example.com/api/v1/' } };
  let asked;
  globalThis.fetch = async (url) => { asked = url; return api(); };
  const next = async () => new Response(INDEX, { headers: { 'content-type': 'text/html; charset=UTF-8', etag: '"x"' } });
  const res = await handler(new Request(`https://app.example.com${path}?src=qr`), { next });
  return { res, text: await res.text(), asked };
};

test('edge function: published hostel', async () => {
  const { res, text, asked } = await run(() => Response.json({ data: hostel() }));
  assert.equal(asked, 'https://api.example.com/api/v1/public/hostels/lotus');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('etag'), null);
  assert.match(text, /canonical" href="https:\/\/app\.example\.com\/hostel\/lotus"/);
  assert.equal(config.path, '/hostel/*');
});

test('edge function: a page that is not published answers 404 with the normal app', async () => {
  const { res, text } = await run(() => Response.json({ data: null }, { status: 404 }));
  assert.equal(res.status, 404);
  assert.match(text, /<div id="root"><\/div>/);
});

test('edge function: API down, rate limited or a damaged link serves the normal app', async () => {
  for (const api of [() => { throw new Error('down'); }, () => new Response('no', { status: 429 }), () => new Response('<html>', { status: 200 })]) {
    const { res, text } = await run(api);
    assert.equal(res.status, 200);
    assert.match(text, /<div id="root"><\/div>/);
  }
  const bad = await run(() => Response.json({ data: hostel() }), '/hostel/%E0%A4%A');
  assert.equal(bad.res.status, 200);
});
