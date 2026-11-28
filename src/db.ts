import Dexie, { type Table } from 'dexie';
export type PlannerItem = { id?: number; title: string; date: string; time?: string; category?: string; location?: string; note?: string; status: 'pending'|'done'; createdAt: string; synced: boolean };
class PlannerDB extends Dexie { items!: Table<PlannerItem, number>; constructor(){ super('SmartPlannerDB'); this.version(1).stores({ items: '++id,date,status,synced,category' }); } }
export const db = new PlannerDB();
