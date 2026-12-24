import Dexie, { type Table } from 'dexie';
import type { CatalogItem, Receipt, Settings, Template } from '@/types';

export interface KeyValueRow {
  key: string;
  value: unknown;
}

export class ReceiptForgeDB extends Dexie {
  receipts!: Table<Receipt, string>;
  templates!: Table<Template, string>;
  settings!: Table<Settings, string>;
  catalog!: Table<CatalogItem, string>;
  kv!: Table<KeyValueRow, string>;

  constructor() {
    super('receiptforge');
    this.version(1).stores({
      receipts: 'id, status, meta.receiptNumber, meta.date, templateId, updatedAt, createdAt',
      templates: 'id, name, category, builtin',
      settings: 'id',
      catalog: 'id, name, sku',
      kv: 'key',
    });
  }
}

export const db = new ReceiptForgeDB();
