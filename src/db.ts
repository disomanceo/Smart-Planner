import Dexie, { type Table } from 'dexie';

export type PlannerPriority = 'normal' | 'important' | 'urgent';
export type PlannerItem = {
  id?: number;
  syncId: string;
  title: string;
  date: string;
  time: string;
  endTime: string;
  category: string;
  location: string;
  note: string;
  status: 'pending' | 'done';
  priority: PlannerPriority;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
  attachment?: Blob;
};

class PlannerDB extends Dexie {
  items!: Table<PlannerItem, number>;
  constructor() {
    super('SmartPlannerDB');
    this.version(1).stores({ items: '++id,date,status,synced,category,updatedAt' });
    this.version(2).stores({ items: '++id,date,status,synced,category,updatedAt,syncId,priority' })
      .upgrade(async tx => {
        await tx.table('items').toCollection().modify((item: Partial<PlannerItem>) => {
          item.syncId ||= crypto.randomUUID();
          item.priority ||= 'normal';
          item.synced ??= false;
        });
      });
  }
}
export const db = new PlannerDB();
