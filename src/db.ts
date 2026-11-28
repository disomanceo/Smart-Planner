import Dexie, { type Table } from 'dexie';
export type PlannerItem = {
 id?: number; title: string; date: string; time: string; endTime: string;
 category: string; location: string; note: string; status: 'pending'|'done';
 createdAt: string; updatedAt: string; synced: boolean; attachment?: Blob;
};
class PlannerDB extends Dexie {
 items!: Table<PlannerItem, number>;
 constructor(){ super('SmartPlannerDB'); this.version(1).stores({items:'++id,date,status,synced,category,updatedAt'}); }
}
export const db = new PlannerDB();
