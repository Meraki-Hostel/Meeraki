import type { InventoryView } from '@/contract/interfaces';

/** Items that need re-ordering first, then the rest, each group A–Z. */
export function lowStockFirst(items: InventoryView[]): InventoryView[] {
  return [...items].sort((a, b) => Number(b.lowStock) - Number(a.lowStock) || a.name.localeCompare(b.name));
}

export const lowStockCount = (items: InventoryView[]) => items.filter((i) => i.lowStock).length;
