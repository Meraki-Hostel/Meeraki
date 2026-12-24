import type { InventoryView } from '@/contract/interfaces';
import { lowStockCount, lowStockFirst } from '@/lib/inventory';

const item = (name: string, lowStock: boolean) => ({ id: name, name, lowStock }) as InventoryView;

test('low-stock items come first, each group in alphabetical order', () => {
  const list = [item('Soap', false), item('Bulbs', true), item('Brooms', false), item('Mops', true)];
  expect(lowStockFirst(list).map((i) => i.name)).toEqual(['Bulbs', 'Mops', 'Brooms', 'Soap']);
});

test('sorting does not change the original list', () => {
  const list = [item('B', false), item('A', true)];
  lowStockFirst(list);
  expect(list.map((i) => i.name)).toEqual(['B', 'A']);
});

test('counts the low-stock items', () => {
  expect(lowStockCount([item('A', true), item('B', false), item('C', true)])).toBe(2);
  expect(lowStockCount([])).toBe(0);
});
