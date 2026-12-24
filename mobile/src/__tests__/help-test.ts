import { CONTACT, faqFor } from '@/lib/help';

test.each(['student', 'manager', 'owner'] as const)('%s gets the shared questions plus their own', (role) => {
  const items = faqFor(role);
  expect(items.length).toBeGreaterThan(3);
  expect(items[0].q).toMatch(/sign in/i);
});

test('every question has an answer and no question repeats', () => {
  for (const role of ['student', 'manager', 'owner'] as const) {
    const items = faqFor(role);
    for (const f of items) { expect(f.q.trim()).not.toBe(''); expect(f.a.trim()).not.toBe(''); }
    expect(new Set(items.map((f) => f.q)).size).toBe(items.length);
  }
});

test('contact lines are filled in', () => {
  expect(CONTACT.length).toBeGreaterThan(0);
  for (const c of CONTACT) { expect(c.title).not.toBe(''); expect(c.body).not.toBe(''); }
});
