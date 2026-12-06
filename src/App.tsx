import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Cloud, CloudOff, ImagePlus, ListTodo, MapPin, Mic, Plus, Search, Settings, Sparkles, Trash2, X, AlertTriangle, RefreshCw, Bell, BellRing } from 'lucide-react';
import { db, type PlannerItem, type PlannerPriority } from './db';
import { version as appVersion } from '../package.json';

const DEFAULT_SHEET_ID = '1PrS7tMG3GWudvhz-0_izDBU-nDRndO3RSTUVIZxa9As';
const DEFAULT_ENDPOINT = 'https://script.google.com/macros/s/AKfycby_-GnSM3pxt7NDS_7DClGQ185tSzWmXf1Vjnf-XC0p1nsivQ2NrGcgUYOefydiguHRyQ/exec';
const PUSH_SERVER = 'https://ceo-planner-push.disomanceo.workers.dev';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
const fmt = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const newId = () => crypto.randomUUID?.() || 'sp-' + Date.now() + '-' + Math.random().toString(36).slice(2);
const blank = (): Omit<PlannerItem, 'id'> => ({
  syncId: newId(), title: '', date: today(), time: '', endTime: '', category: 'ทั่วไป',
  location: '', note: '', status: 'pending', priority: 'normal',
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), synced: false
});
const categories = ['ทั่วไป', 'ประชุม', 'งานโรงเรียน', 'กำหนดส่ง', 'ส่วนตัว', 'เดินทาง'];
type SpeechWindow = Window & { SpeechRecognition?: new () => SpeechRecognition; webkitSpeechRecognition?: new () => SpeechRecognition };
type SpeechRecognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: any) => void) | null; onerror: ((e: any) => void) | null; start: () => void; stop: () => void };

function dueMeta(item: PlannerItem) {
  if (item.status === 'done') return null;
  if (item.priority === 'urgent') return { label: 'ด่วนมาก', cls: 'border-red-300 bg-red-100 text-red-800' };
  if (item.priority === 'important') return { label: 'สำคัญ', cls: 'border-rose-300 bg-rose-50 text-rose-800' };
  const diff = Math.round((Date.parse(item.date + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000);
  if (diff < 0) return { label: 'เลยกำหนด ' + Math.abs(diff) + ' วัน', cls: 'border-red-300 bg-red-100 text-red-800' };
  if (diff === 0) return { label: 'วันนี้', cls: 'border-orange-300 bg-orange-100 text-orange-800' };
  if (diff === 1) return { label: 'พรุ่งนี้', cls: 'border-amber-300 bg-amber-100 text-amber-900' };
  if (diff <= 3) return { label: 'อีก ' + diff + ' วัน', cls: 'border-yellow-300 bg-yellow-100 text-yellow-900' };
  if (diff <= 7) return { label: 'อีก ' + diff + ' วัน', cls: 'border-sky-300 bg-sky-100 text-sky-800' };
  return { label: 'อีก ' + diff + ' วัน', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' };
}

export default function App() {
  const [items, setItems] = useState<PlannerItem[]>([]);
  const [tab, setTab] = useState<'today' | 'all' | 'calendar' | 'settings'>('today');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [detail, setDetail] = useState<PlannerItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [pastActivitiesCollapsed, setPastActivitiesCollapsed] = useState(true);
  const [draft, setDraft] = useState(blank());
  const [editing, setEditing] = useState<number | null>(null);
  const [month, setMonth] = useState(today().slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today());
  const [dayPopup, setDayPopup] = useState(false);
  const [holidayDates, setHolidayDates] = useState<string[]>(() => {
    try { const saved = JSON.parse(localStorage.getItem('sp-holiday-dates') || '[]'); return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)) : []; }
    catch { return []; }
  });
  // One fixed shared database for every browser/device.
  const [endpoint] = useState(DEFAULT_ENDPOINT);
  const [spreadsheetId] = useState(DEFAULT_SHEET_ID);
  const [welcomeTitle, setWelcomeTitle] = useState(localStorage.getItem('sp-welcome-title') || 'วางแผนกิจกรรมโรงเรียนวัดไผ่มุ้ง');
  const [welcomeSubtitle, setWelcomeSubtitle] = useState(localStorage.getItem('sp-welcome-subtitle') || 'จัดการงาน กำหนดการ และติดตามกิจกรรมได้ในที่เดียว');
  const [notice, setNotice] = useState('');
  const [noticeType, setNoticeType] = useState<'success' | 'error' | 'info'>('info');
  const [busy, setBusy] = useState(false);
  const [unsyncedCount, setUnsyncedCount] = useState(0);
  const syncLock = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notificationEnabled, setNotificationEnabled] = useState(() => localStorage.getItem('sp-notifications-enabled') === 'true');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() => 'Notification' in window ? Notification.permission : 'unsupported');
  const [pushRegistered, setPushRegistered] = useState(() => localStorage.getItem('sp-push-enabled') === 'true');

  useEffect(() => { localStorage.setItem('sp-holiday-dates', JSON.stringify(holidayDates)); }, [holidayDates]);

  const toggleHoliday = (date: string) => setHolidayDates(current => current.includes(date) ? current.filter(x => x !== date) : [...current, date].sort());

  const load = async () => { const all = await db.items.orderBy('date').toArray(); setItems(all.filter(x => !x.deletedAt)); setUnsyncedCount(all.filter(x => !x.synced).length); };

  const syncPending = async (manual = false): Promise<boolean> => {
    if (!navigator.onLine) { if (manual) { setNotice('Offline. Changes will sync when this device reconnects.'); setNoticeType('info'); } return false; }
    if (syncLock.current) return false;
    syncLock.current = true; setBusy(true);
    try {
      const pull = async () => {
        const response = await fetch(DEFAULT_ENDPOINT + '?action=list&_=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) throw new Error('Could not read Google Sheets. HTTP ' + response.status);
        const data = await response.json();
        if (!data.ok || !Array.isArray(data.items)) throw new Error(data.error || 'Invalid shared database response');
        return data.items as PlannerItem[];
      };
      const mergeRemote = async (remoteItems: PlannerItem[]) => {
        for (const remote of remoteItems) {
          if (!remote.syncId) continue;
          const local = await db.items.where('syncId').equals(remote.syncId).first();
          if (!local) { const { id: _id, attachment: _attachment, ...clean } = remote; await db.items.add({ ...clean, synced: true }); continue; }
          const lt = Date.parse(local.updatedAt || local.createdAt || ''); const rt = Date.parse(remote.updatedAt || remote.createdAt || '');
          if (!Number.isFinite(lt) || (Number.isFinite(rt) && rt >= lt)) { const { id: _id, attachment: _attachment, ...clean } = remote; await db.items.update(local.id!, { ...clean, id: local.id, synced: true, attachment: local.attachment }); }
        }
      };
      await mergeRemote(await pull());
      const localItems = await db.items.toArray();
      const payloadItems = localItems.map(({ attachment: _attachment, ...item }) => item);
      const response = await fetch(DEFAULT_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'sync', spreadsheetId: DEFAULT_SHEET_ID, items: payloadItems }) });
      if (!response.ok) throw new Error('Could not save Google Sheets. HTTP ' + response.status);
      const result = await response.json(); if (!result.ok) throw new Error(result.error || 'Google Sheets rejected the update');
      const confirmed = new Set<string>(Array.isArray(result.syncedIds) ? result.syncedIds : []);
      if (confirmed.size !== localItems.length) throw new Error('Google Sheets did not confirm every activity');
      const verifiedItems = await pull(); await mergeRemote(verifiedItems);
      const verifiedIds = new Set(verifiedItems.map(x => x.syncId).filter(Boolean));
      const afterMerge = await db.items.toArray();
      const missing = afterMerge.filter(x => !verifiedIds.has(x.syncId));
      if (missing.length) throw new Error(missing.length + ' activities are missing from the shared database');
      await db.items.bulkUpdate(afterMerge.filter(x => x.id !== undefined && verifiedIds.has(x.syncId)).map(x => ({ key: x.id!, changes: { synced: true } })));
      await load(); localStorage.setItem('sp-last-sync', new Date().toISOString());
      if (manual) { setNotice('Google Sheets sync verified: ' + verifiedItems.length + ' activities.'); setNoticeType('success'); }
      return true;
    } catch (e) { setNotice('Sync failed; changes remain saved on this device: ' + (e as Error).message); setNoticeType('error'); return false; }
    finally { syncLock.current = false; setBusy(false); }
  };

  useEffect(() => {
    localStorage.removeItem('sp-sheets-id'); localStorage.removeItem('sp-sheets-endpoint');
    // One full reconciliation when the app is opened; no background polling.
    void load().then(() => void syncPending(false));
    // Retry only when the device reconnects and there are unsynced local changes.
    const onOnline = async () => {
      const pendingChanges = await db.items.filter(x => !x.synced).count();
      if (pendingChanges > 0) void syncPending(false);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    if (!notificationEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (localStorage.getItem('sp-push-enabled') === 'true') return;
    const checkReminders = () => {
      const now = Date.now();
      for (const item of items) {
        if (item.status !== 'pending' || item.deletedAt || !item.date) continue;
        const eventTime = item.time || '09:00';
        const eventAt = new Date(item.date + 'T' + eventTime + ':00+07:00').getTime();
        if (!Number.isFinite(eventAt) || eventAt <= now) continue;
        for (const minutes of [1440, 30, 15]) {
          const reminderAt = eventAt - minutes * 60_000;
          if (now < reminderAt || now >= reminderAt + 90_000) continue;
          const key = 'sp-notified:' + item.syncId + ':' + minutes;
          if (localStorage.getItem(key)) continue;
          const lead = minutes === 1440 ? 'พรุ่งนี้' : 'อีก ' + minutes + ' นาที';
          const body = item.title + ' • ' + lead + ' (' + eventTime + ' น.)' + (item.location ? ' • ' + item.location : '');
          const notification = new Notification('Ceo Planner: ใกล้ถึงกำหนดการ', { body, icon: '/ceo-planner-avatar.webp', tag: key });
          notification.onclick = () => { window.focus(); setTab('today'); notification.close(); };
          localStorage.setItem(key, new Date().toISOString());
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 30_000);
    const onVisible = () => { if (document.visibilityState === 'visible') checkReminders(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [items, notificationEnabled]);

  const activeItems = items;
  const pending = activeItems.filter(x => x.status === 'pending');
  const done = activeItems.filter(x => x.status === 'done');
  const filtered = useMemo(() => activeItems.filter(x => (x.title + ' ' + x.note + ' ' + x.location + ' ' + x.category).toLowerCase().includes(search.toLowerCase())), [items, search]);
  const statusFiltered = statusFilter === 'all' ? filtered : filtered.filter(x => x.status === statusFilter);
  const monthItems = useMemo(() => items.filter(x => x.date.startsWith(month + '-')).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)), [items, month]);
  const baseShown = tab === 'today' ? statusFiltered.filter(x => x.date === today()) : statusFiltered;
  const shown = baseShown;
  const sortedShown = [...shown].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const pastActivities = tab === 'all' ? sortedShown.filter(x => x.date < today()) : [];
  const currentAndFutureActivities = tab === 'all' ? sortedShown.filter(x => x.date >= today()) : sortedShown;
  const renderActivityCards = (list: PlannerItem[]) => list.map(x => {
    const due = dueMeta(x);
    return <article key={x.id} className={'planner-activity flex items-center gap-1.5 rounded-xl border bg-white px-1.5 shadow-sm ' + (x.priority === 'urgent' && x.status !== 'done' ? 'border-red-200' : 'border-amber-100/80')}>
      <button type="button" aria-label={x.status === 'done' ? 'เปิดกิจกรรมอีกครั้ง' : 'ทำเครื่องหมายว่าเสร็จ'} onClick={() => void toggle(x)} className="grid min-h-11 w-9 shrink-0 place-items-center rounded-lg">
        <span className={'grid h-5 w-5 place-items-center rounded-full border ' + (x.status === 'done' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 text-transparent')}><Check size={13} /></span>
      </button>
      <button type="button" aria-label={x.title} onClick={() => openDetail(x)} className="min-h-11 min-w-0 flex-1 rounded-lg py-1 text-left">
        <span className="flex min-w-0 items-center gap-1.5 leading-4">
          <span className={'min-w-0 flex-1 truncate text-[13px] font-semibold ' + (x.status === 'done' ? 'text-slate-400 line-through' : '')}>{x.title}</span>
          {x.category && <span className="hidden max-w-20 shrink-0 truncate rounded bg-emerald-50 px-1 text-[10px] text-emerald-800 sm:inline">{x.category}</span>}
          {due && <span className={'max-w-16 shrink-0 truncate rounded border px-1 text-[10px] leading-[14px] sm:max-w-24 ' + due.cls}>{due.label}</span>}
        </span>
        <ActivityMeta item={x} showDate />
      </button>
      <span title={x.synced ? 'ซิงค์แล้ว' : 'รอซิงค์'} className={'shrink-0 pr-1 ' + (x.synced ? 'text-emerald-600' : 'text-amber-500')}>{x.synced ? <Cloud size={14} /> : <CloudOff size={14} />}</span>
    </article>;
  });
  const openNew = (date = today()) => { setDayPopup(false); setEditing(null); setDraft({ ...blank(), date }); setPreview(null); setDetail(null); setModal(true); };
  const openDetail = (x: PlannerItem) => { setDayPopup(false); setDetail(x); };
  const openEdit = (x: PlannerItem) => { setDetail(null); setEditing(x.id!); setDraft({ ...x }); setPreview(x.attachment ? URL.createObjectURL(x.attachment) : null); setModal(true); };


  const save = async () => {
    if (!draft.title.trim()) { setNotice('Please enter an activity title.'); setNoticeType('info'); return; }
    setBusy(true); const now = new Date().toISOString();
    const value = { ...draft, syncId: draft.syncId || newId(), title: draft.title.trim(), updatedAt: now, synced: false };
    if (editing) await db.items.update(editing, value); else await db.items.add({ ...value, createdAt: now });
    await load(); setBusy(false); setModal(false);
    setNotice('บันทึกกิจกรรมแล้ว กำลังซิงค์ข้อมูลไปยัง Google Sheets'); setNoticeType('info'); await syncPending(true);
  };

  const toggle = async (x: PlannerItem) => {
    await db.items.update(x.id!, { status: x.status === 'done' ? 'pending' : 'done', updatedAt: new Date().toISOString(), synced: false });
    await load(); await syncPending(true);
    const updated = await db.items.where('syncId').equals(x.syncId).first(); if (updated && !updated.deletedAt) setDetail(updated);
  };
  const remove = async (x: PlannerItem) => {
    if (!confirm('Delete this activity from all devices after syncing with Google Sheets?')) return;
    const now = new Date().toISOString(); await db.items.update(x.id!, { deletedAt: now, updatedAt: now, synced: false });
    await load(); setModal(false); setDetail(null);
    if (navigator.onLine) await syncPending(true); else { setNotice('Delete queued. It will sync when this device is online.'); setNoticeType('info'); }
  };
  const attach = (f?: File) => { if (!f) return; setDraft(d => ({ ...d, attachment: f })); setPreview(URL.createObjectURL(f)); };
  const voice = () => {
    const W = window as SpeechWindow;
    const C = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!C) { setNotice('เบราว์เซอร์นี้ไม่รองรับการบันทึกเสียงเป็นข้อความ'); setNoticeType('info'); return; }
    const r = new C(); r.lang = 'th-TH'; r.continuous = false; r.interimResults = false;
    r.onresult = e => setDraft(d => ({ ...d, title: (d.title + ' ' + e.results[0][0].transcript).trim() }));
    r.onerror = () => { setNotice('ไม่สามารถรับเสียงได้ กรุณาลองอีกครั้ง'); setNoticeType('error'); };
    r.start();
  };
  const saveSettings = async () => {
    localStorage.setItem('sp-sheets-id', DEFAULT_SHEET_ID); localStorage.setItem('sp-sheets-endpoint', DEFAULT_ENDPOINT);
    localStorage.setItem('sp-welcome-title', welcomeTitle.trim()); localStorage.setItem('sp-welcome-subtitle', welcomeSubtitle.trim());
    setNotice('บันทึกการตั้งค่าแล้ว'); setNoticeType('success');
  };
  const getPushSubscription = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับ Push Notification');
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const keyResponse = await fetch(PUSH_SERVER + '/vapid-public-key');
      const keyData = await keyResponse.json();
      if (!keyResponse.ok || !keyData.publicKey) throw new Error('ไม่สามารถอ่านกุญแจ Push Server ได้');
      const padding = '='.repeat((4 - keyData.publicKey.length % 4) % 4);
      const base64 = (keyData.publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
      const raw = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    }
    const response = await fetch(PUSH_SERVER + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subscription) });
    if (!response.ok) throw new Error('ไม่สามารถลงทะเบียนอุปกรณ์กับ Push Server ได้');
    return subscription;
  };
  const enableNotifications = async () => {
    if (!('Notification' in window)) { setNotificationPermission('unsupported'); setNotice('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน กรุณาเปิด Ceo Planner ผ่าน Chrome หรือเพิ่มเป็นแอปบนหน้าจอหลัก'); setNoticeType('error'); return; }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    if (permission !== 'granted') { localStorage.setItem('sp-notifications-enabled', 'false'); setNotificationEnabled(false); setNotice(permission === 'denied' ? 'ยังไม่ได้รับอนุญาต กรุณาอนุญาตการแจ้งเตือนในการตั้งค่าเว็บไซต์ของเบราว์เซอร์' : 'ยังไม่ได้อนุญาตการแจ้งเตือน'); setNoticeType('info'); return; }
    try {
      await getPushSubscription();
      localStorage.setItem('sp-notifications-enabled', 'true'); localStorage.setItem('sp-push-enabled', 'true'); setNotificationEnabled(true); setPushRegistered(true);
      setNotice('เปิดใช้งาน Push Notification แล้ว อุปกรณ์นี้ลงทะเบียนรับการแจ้งเตือนจากเซิร์ฟเวอร์เรียบร้อย'); setNoticeType('success');
    } catch (error) { localStorage.setItem('sp-notifications-enabled', 'true'); localStorage.setItem('sp-push-enabled', 'false'); setNotificationEnabled(true); setPushRegistered(false); setNotice('เชื่อมต่อ Push Server ไม่สำเร็จ แต่ยังใช้การแจ้งเตือนขณะเปิดแอปได้: ' + (error as Error).message); setNoticeType('error'); }
  };
  const testNotification = async () => {
    if (!('Notification' in window)) { setNotice('เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน'); setNoticeType('error'); return; }
    let permission = Notification.permission;
    if (permission !== 'granted') { permission = await Notification.requestPermission(); setNotificationPermission(permission); }
    if (permission !== 'granted') { setNotice('ไม่สามารถทดสอบได้ เนื่องจากยังไม่ได้อนุญาตการแจ้งเตือน'); setNoticeType('error'); return; }
    try {
      const subscription = await getPushSubscription();
      const response = await fetch(PUSH_SERVER + '/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subscription) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error('Push Server ไม่สามารถส่งข้อความทดสอบได้');
      localStorage.setItem('sp-notifications-enabled', 'true'); localStorage.setItem('sp-push-enabled', 'true'); setNotificationEnabled(true); setPushRegistered(true);
      setNotice('ส่ง Push ทดสอบจากเซิร์ฟเวอร์แล้ว กรุณาตรวจสอบหน้าจออุปกรณ์'); setNoticeType('success');
    } catch (error) { localStorage.setItem('sp-notifications-enabled', 'true'); localStorage.setItem('sp-push-enabled', 'false'); setNotificationEnabled(true); setPushRegistered(false); setNotice('ทดสอบ Push ไม่สำเร็จ: ' + (error as Error).message + ' — ยังใช้การแจ้งเตือนขณะเปิดแอปได้'); setNoticeType('error'); }
  };
  const disableNotifications = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) { await fetch(PUSH_SERVER + '/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: subscription.endpoint }) }); await subscription.unsubscribe(); }
    } catch { /* local disable still takes effect */ }
    localStorage.setItem('sp-notifications-enabled', 'false'); localStorage.setItem('sp-push-enabled', 'false'); setNotificationEnabled(false); setPushRegistered(false); setNotice('ปิดการแจ้งเตือนบนอุปกรณ์นี้แล้ว'); setNoticeType('info');
  };
  const changeMonth = (offset: number) => setMonth(current => { const [year, monthNumber] = current.split('-').map(Number); const date = new Date(year, monthNumber - 1 + offset, 1); return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0'); });
  const onCalendarTouchStart = (event: React.TouchEvent<HTMLDivElement>) => { touchStartX.current = event.touches[0].clientX; touchStartY.current = event.touches[0].clientY; };
  const onCalendarTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => { if (touchStartX.current === null || touchStartY.current === null) return; const dx = event.changedTouches[0].clientX - touchStartX.current; const dy = event.changedTouches[0].clientY - touchStartY.current; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.25) changeMonth(dx < 0 ? 1 : -1); touchStartX.current = null; touchStartY.current = null; };

  const monthDays = () => {
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1).getDay();
    const count = new Date(y, m, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  };

  return <main data-app-version={appVersion} className="min-h-screen bg-[#f6f8f0] pb-24 text-emerald-950">
    <header className="relative overflow-hidden text-white">
      <svg aria-hidden="true" className="planner-hero-art" viewBox="0 0 680 160" fill="none" preserveAspectRatio="xMaxYMid slice">
        <defs><pattern id="planner-diamond" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M16 2 30 16 16 30 2 16Z" stroke="#f4d38a" strokeOpacity=".19"/><circle cx="16" cy="16" r="1.2" fill="#f4d38a" fillOpacity=".5"/></pattern><linearGradient id="planner-art-fade"><stop stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#fff"/></linearGradient><mask id="planner-art-mask"><rect width="680" height="160" fill="url(#planner-art-fade)"/></mask></defs>
        <g mask="url(#planner-art-mask)"><rect width="680" height="160" fill="url(#planner-diamond)"/><path d="M225 168C345 160 365 43 523 49c74 3 108 32 174-12M183 166C357 137 362 10 522 20c70 5 109 19 176-19M315 172c60-47 119-63 208-60 71 3 106-19 175-80" stroke="#f4d38a" strokeOpacity=".56"/></g>
      </svg>
      <div className="relative mx-auto max-w-5xl px-3.5 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="brand-mark"><img src="/ceo-planner-avatar.webp" alt="Ceo Planner" /></div>
            <div className="min-w-0"><p className="truncate text-[10px] tracking-wide text-amber-100">วางแผน • บันทึก • ติดตาม</p><h1 className="whitespace-nowrap text-lg font-bold leading-5 sm:text-xl">Ceo Planner</h1><p className="text-[10px] font-medium leading-3 text-amber-200 sm:text-[11px]">By ผอ.สุธน<span className="hidden font-normal text-emerald-100 sm:inline"> · ระบบวางแผนกิจกรรมโรงเรียน</span></p></div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <div className="text-right text-[10px] leading-3 sm:text-xs sm:leading-[14px]">
              <p className="flex items-center justify-end gap-1 font-semibold text-emerald-50">{navigator.onLine ? <><span className="h-2 w-2 rounded-full bg-lime-300" /> ออนไลน์</> : <><span className="h-2 w-2 rounded-full bg-red-400" /> ออฟไลน์</>}</p>
              <p className="text-amber-200">{busy ? 'กำลังซิงค์…' : unsyncedCount ? 'รอซิงค์ ' + unsyncedCount : 'ซิงค์แล้ว'}</p>
            </div>
            <span className="rounded-full border border-amber-200/40 bg-amber-100/10 px-2 py-1 text-[10px] text-amber-100">v{appVersion}</span>
            <div className="hidden items-center gap-2 sm:flex"><div className="text-right"><p className="text-sm font-semibold">นายสุธน พุทธรัตน์</p><p className="text-xs text-emerald-100">ผู้อำนวยการโรงเรียน</p></div><img src="/ceo-planner-avatar.webp" alt="ผู้อำนวยการ" className="h-10 w-10 rounded-full border-2 border-amber-300 bg-white object-contain" /></div>
          </div>
        </div>
        <p className="mt-0.5 text-[10px] leading-3 text-emerald-100 sm:text-[11px]">{new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>
    </header>

    <section className="planner-content mx-auto max-w-[1440px] space-y-3 px-5">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Stat icon={<ListTodo />} label="ทั้งหมด" value={items.length} onClick={() => { setTab("all"); setStatusFilter("all"); }} />
        <Stat icon={<Clock3 />} label="รอดำเนินการ" value={pending.length} onClick={() => { setTab("all"); setStatusFilter("pending"); }} />
        <Stat icon={<CheckCircle2 />} label="เสร็จแล้ว" value={done.length} onClick={() => { setTab("all"); setStatusFilter("done"); }} />
      </div>

      {notice && <div className={'flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ' + (noticeType === 'success' ? 'border-emerald-300 bg-emerald-100 text-emerald-900' : noticeType === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900')}>
        <span className="flex items-center gap-2">{noticeType === 'success' ? <CheckCircle2 size={18} className="shrink-0" /> : noticeType === 'error' ? <AlertTriangle size={18} className="shrink-0" /> : <RefreshCw size={16} className="shrink-0" />}{notice}</span>
        <button onClick={() => setNotice('')}><X size={16} /></button>
      </div>}

      {tab === 'settings' ? <div className="rounded-xl border border-amber-200/70 bg-white p-5 shadow-sm">
        <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><Settings className="text-emerald-800" /> การเชื่อมต่อและข้อมูล</h2>
        <p className="mb-4 text-sm text-slate-500">ปรับข้อความหน้าแรกและกำหนด Google Sheets ที่ต้องการใช้ได้จากที่นี่</p>
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="mb-2 flex items-center gap-2"><BellRing className="text-emerald-800" /><h3 className="font-semibold text-emerald-950">ระบบแจ้งเตือนกิจกรรม</h3></div>
          <p className="mb-3 text-sm text-slate-600">แจ้งเตือนล่วงหน้า 1 วัน, 30 นาที และ 15 นาทีก่อนเริ่มกิจกรรม (กิจกรรมที่ไม่ระบุเวลาใช้ 09:00 น.)</p>
          <p className="mb-3 text-xs text-slate-600">สถานะสิทธิ์: {notificationPermission === 'unsupported' ? 'เบราว์เซอร์ไม่รองรับ' : notificationPermission === 'granted' ? 'อนุญาตแล้ว' : notificationPermission === 'denied' ? 'ถูกปฏิเสธ — ต้องแก้ในตั้งค่าเว็บไซต์' : 'ยังไม่ได้อนุญาต'} · {notificationEnabled ? 'เปิดระบบอยู่' : 'ปิดระบบอยู่'} · {pushRegistered ? 'เชื่อมต่อ Push Server แล้ว' : 'ยังไม่เชื่อมต่อ Push Server'}</p>
          <div className="flex flex-wrap gap-2">
            {notificationEnabled ? <button className="secondary" onClick={disableNotifications}><Bell size={16} /> ปิดการแจ้งเตือน</button> : <button className="primary" onClick={() => void enableNotifications()}><Bell size={16} /> เปิดใช้งานการแจ้งเตือน</button>}
            <button className="secondary" onClick={() => void testNotification()}><BellRing size={16} /> ทดสอบ Push Server</button>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Push Server ตรวจสอบกิจกรรมจาก Google Sheets ทุก 1 นาที และส่งแจ้งเตือนล่วงหน้า 1 วัน, 30 นาที และ 15 นาที แม้ปิดหน้าแอป อุปกรณ์ต้องเชื่อมอินเทอร์เน็ตและอนุญาตการแจ้งเตือน โดยเปิดใช้งานแยกในแต่ละอุปกรณ์</p>
        </div>
        <div className="mb-5 rounded-xl border border-amber-100 bg-amber-50/50 p-4">
          <h3 className="mb-3 font-semibold text-emerald-900">ข้อความหน้าแรก</h3>
          <label className="mb-1 block text-sm font-medium">หัวข้อหลัก</label>
          <input className="field" placeholder="เช่น วางแผนกิจกรรมโรงเรียนวัดไผ่มุ้ง" value={welcomeTitle} onChange={e => setWelcomeTitle(e.target.value)} maxLength={120} />
          <label className="mb-1 mt-3 block text-sm font-medium">ข้อความอธิบาย</label>
          <textarea className="field min-h-20" placeholder="ข้อความรองใต้หัวข้อ" value={welcomeSubtitle} onChange={e => setWelcomeSubtitle(e.target.value)} maxLength={240} />
        </div>
        <h3 className="mb-3 font-semibold text-emerald-900">การเชื่อมต่อ Google Sheets</h3>
        <label className="mb-1 block text-sm font-medium">Google Apps Script Web App URL</label>
        <input className="field" value={DEFAULT_ENDPOINT} readOnly />
        <label className="mb-1 mt-3 block text-sm font-medium">Google Spreadsheet ID</label>
        <input className="field" placeholder="วาง ID ของ Google Sheet ที่นี่" value={DEFAULT_SHEET_ID} readOnly />
        <p className="mt-2 text-xs text-slate-500">คัดลอก ID จาก URL ของ Google Sheets ระหว่าง /d/ และ /edit</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="primary" onClick={saveSettings} disabled={busy}>บันทึกการตั้งค่า</button>
          <button className="secondary" onClick={() => void syncPending(true)} disabled={busy}>{busy ? 'กำลังซิงค์…' : 'ซิงค์ข้อมูลที่ค้าง'}</button>
        </div>
        <div className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm">
          <p className="font-semibold text-emerald-950">สถานะข้อมูล</p>
          <p className="mt-1 text-slate-600">ข้อมูลกิจกรรม {items.length} รายการอยู่ใน IndexedDB ของอุปกรณ์นี้</p>
          <p className="text-slate-600">ยังไม่ซิงค์ {unsyncedCount} รายการ</p>
          <p className="mt-1 text-slate-600">ซิงค์ล่าสุด: {localStorage.getItem('sp-last-sync') ? new Date(localStorage.getItem('sp-last-sync')!).toLocaleString('th-TH') : 'ยังไม่มีประวัติ'}</p>
          <p className="mt-3 text-xs text-emerald-800">เชื่อมต่อ Apps Script v0.0.12 แล้ว สามารถเปลี่ยน Spreadsheet ID ได้ ระบบจะส่งกิจกรรมไปยังชีตที่กำหนดโดยไม่ลบข้อมูลเดิม</p>
        </div>
      </div> : tab === 'calendar' ? <div className="rounded-2xl border border-amber-200/70 bg-white p-5 shadow-sm touch-pan-y" onTouchStart={onCalendarTouchStart} onTouchEnd={onCalendarTouchEnd}>
        <div className="mb-4 flex items-center justify-between">
          <button className="iconbtn" aria-label="เดือนก่อนหน้า" onClick={() => changeMonth(-1)}><ChevronLeft /></button>
          <div className="text-center"><h2 className="font-semibold">{new Date(month + '-01').toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}</h2><p className="mt-0.5 text-[10px] text-slate-400 sm:hidden">ปัดซ้าย–ขวาเพื่อเปลี่ยนเดือน</p></div>
          <button className="iconbtn" aria-label="เดือนถัดไป" onClick={() => changeMonth(1)}><ChevronRight /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400">{['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(d => <div key={d} className="py-2">{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">{monthDays().map((day, i) => { const key = day ? month + '-' + String(day).padStart(2, '0') : ''; const count = items.filter(x => x.date === key).length; const isWeekend = !!key && [0, 6].includes(new Date(key + 'T00:00:00').getDay()); const isHoliday = isWeekend || (!!key && holidayDates.includes(key)); const isToday = !!key && key === today(); const indicatorTone = count >= 3 ? 'bg-red-500' : 'bg-orange-400'; return <div key={i} className="min-w-0">{day && <button onClick={() => { setSelectedDate(key); setDayPopup(true); }} aria-label={(isToday ? 'วันนี้ ' : '') + 'ดูวันที่ ' + day + ' มี ' + count + ' กิจกรรม'} className={'relative min-h-16 w-full rounded-lg px-1 pb-2 pt-2 text-sm transition ' + (isHoliday ? 'bg-slate-200 font-semibold text-slate-600' : key === selectedDate ? 'bg-emerald-800 font-semibold text-white ring-2 ring-amber-400' : count ? 'bg-amber-50 font-semibold text-emerald-900' : 'hover:bg-emerald-50') + (isToday ? ' ring-2 ring-amber-500 shadow-md' : '')}>{day}{isToday && <span className={'block text-[9px] font-extrabold ' + (isHoliday ? 'text-amber-700' : key === selectedDate ? 'text-amber-200' : 'text-amber-700')}>วันนี้</span>}{isHoliday && <span className="block text-[9px] font-semibold">วันหยุด</span>}{count > 0 && <span className={'block text-[10px] ' + (isHoliday ? 'text-slate-500' : key === selectedDate ? 'text-emerald-100' : 'text-slate-600')}>{count} งาน</span>}{count > 0 && <span className={'absolute bottom-1 left-1/2 h-1 w-5 -translate-x-1/2 rounded-full animate-pulse ' + indicatorTone} />}</button>}</div>; })}</div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"><span className="flex items-center gap-2"><span className="h-3 w-5 rounded-full bg-orange-400" /> 1–2 งาน</span><span className="flex items-center gap-2"><span className="h-3 w-5 rounded-full bg-red-500" /> 3 งานขึ้นไป</span><span className="flex items-center gap-2"><span className="h-4 w-4 rounded bg-slate-200" /> วันหยุด / เสาร์–อาทิตย์</span></div>
        <div className="mt-4 border-t border-slate-100 pt-3">
          <h3 className="mb-2 text-sm font-bold text-slate-700">กิจกรรมทั้งหมดในเดือนนี้</h3>
          {monthItems.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">ไม่มีนัดหมายหรือกิจกรรมในเดือนนี้</p> : <div className="space-y-1.5">{monthItems.map(x => <CalendarActivityRow key={x.id} item={x} showDate onClick={() => { setSelectedDate(x.date); openDetail(x); }} />)}</div>}
        </div>
      </div> : <>
        <div className="planner-search" role="search">
          <Search className="planner-search-icon" size={19} aria-hidden="true" />
          <input aria-label="ค้นหาชื่อ งาน สถานที่ หรือรายละเอียด" placeholder="ค้นหาชื่อ งาน สถานที่ หรือรายละเอียด…" value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button type="button" aria-label="ล้างคำค้นหา" onClick={() => setSearch('')}><X size={16} aria-hidden="true" /></button>}
        </div>
        {(tab === 'today' || statusFilter !== 'all') && <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{statusFilter === 'pending' ? 'กิจกรรมรอดำเนินการ' : statusFilter === 'done' ? 'กิจกรรมที่เสร็จแล้ว' : 'กิจกรรมวันนี้'}</h2><button className="text-sm font-medium text-emerald-800" onClick={() => setTab(tab === 'today' ? 'all' : 'today')}>{tab === 'today' ? 'ดูทั้งหมด' : 'เฉพาะวันนี้'}</button></div>}
        <div className="space-y-3">
          {shown.length === 0 ? <div className="rounded-2xl border border-amber-100 bg-white py-12 text-center text-sm text-slate-400"><CalendarDays className="mx-auto mb-2" size={28} />ยังไม่มีกิจกรรมในรายการนี้</div> : <>
            {tab === 'all' && pastActivities.length > 0 && <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/80">
              <button type="button" onClick={() => setPastActivitiesCollapsed(value => !value)} aria-expanded={!pastActivitiesCollapsed} className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100">
                <span className="flex items-center gap-2"><Clock3 size={16} className="text-slate-500" />กิจกรรมที่ผ่านมาแล้ว <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600">{pastActivities.length}</span></span>
                <span className="flex items-center gap-1 text-xs font-medium text-emerald-800">{pastActivitiesCollapsed ? 'แสดงรายการ' : 'ซ่อนรายการ'} <ChevronRight size={16} className={'transition-transform ' + (pastActivitiesCollapsed ? '' : 'rotate-90')} /></span>
              </button>
              {!pastActivitiesCollapsed && <div className="space-y-1.5 border-t border-slate-200 p-2">{renderActivityCards(pastActivities)}</div>}
            </div>}
            {tab === 'all' && <div className="mb-1 text-xs font-semibold text-emerald-800">กิจกรรมวันนี้และกำหนดการถัดไป ({currentAndFutureActivities.length})</div>}
            <div className="space-y-1.5">{renderActivityCards(currentAndFutureActivities)}</div>
          </>}
        </div>
      </>}
    </section>

    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-amber-200 bg-white/95 px-3 pb-safe pt-2 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center justify-around">
        <Nav active={tab === 'today'} icon={<Clock3 />} label="วันนี้" onClick={() => { setTab('today'); setStatusFilter('all'); }} />
        <Nav active={tab === 'all'} icon={<ListTodo />} label="ทั้งหมด" onClick={() => { setTab('all'); setStatusFilter('all'); }} />
        <button onClick={() => openNew()} className="-mt-7 rounded-2xl border border-amber-300 bg-gradient-to-br from-emerald-800 to-emerald-950 p-4 text-amber-100 shadow-lg shadow-emerald-900/20"><Plus size={24} /></button>
        <Nav active={tab === 'calendar'} icon={<CalendarDays />} label="ปฏิทิน" onClick={() => setTab('calendar')} />
        <Nav active={tab === 'settings'} icon={<Settings />} label="ตั้งค่า" onClick={() => setTab('settings')} />
      </div>
    </nav>

    {dayPopup && <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-950/55 p-0 sm:items-center sm:p-4" onClick={() => setDayPopup(false)}>
      <section role="dialog" aria-modal="true" aria-label={'กิจกรรมวันที่ ' + fmt(selectedDate)} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-t-2 border-amber-300 bg-white p-5 shadow-2xl sm:rounded-3xl" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-emerald-700">รายละเอียดประจำวัน</p><h2 className="mt-1 text-lg font-bold text-emerald-950">{fmt(selectedDate)}</h2><p className="mt-0.5 text-xs text-slate-500">{items.filter(x => x.date === selectedDate).length} กิจกรรม</p></div><button className="iconbtn" aria-label="ปิด" onClick={() => setDayPopup(false)}><X /></button></div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"><div><p className="text-sm font-semibold text-slate-800">สถานะวันหยุด</p><p className="text-xs text-slate-500">{[0, 6].includes(new Date(selectedDate + 'T00:00:00').getDay()) ? 'วันเสาร์–อาทิตย์เป็นวันหยุดอัตโนมัติ' : holidayDates.includes(selectedDate) ? 'กำหนดเป็นวันหยุดแล้ว' : 'วันทำการปกติ'}</p></div><button disabled={[0, 6].includes(new Date(selectedDate + 'T00:00:00').getDay())} onClick={() => toggleHoliday(selectedDate)} className={'rounded-lg px-3 py-2 text-xs font-semibold ' + ([0, 6].includes(new Date(selectedDate + 'T00:00:00').getDay()) ? 'cursor-not-allowed bg-slate-200 text-slate-500' : holidayDates.includes(selectedDate) ? 'border border-slate-300 bg-white text-slate-700' : 'bg-slate-700 text-white')}>{[0, 6].includes(new Date(selectedDate + 'T00:00:00').getDay()) ? 'วันหยุดอัตโนมัติ' : holidayDates.includes(selectedDate) ? 'ยกเลิกวันหยุด' : 'กำหนดเป็นวันหยุด'}</button></div>
        <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-emerald-900">รายการกิจกรรม</h3><button className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white" onClick={() => openNew(selectedDate)}><Plus size={14} className="mr-1 inline" />เพิ่มกิจกรรม</button></div>
        {items.filter(x => x.date === selectedDate).length === 0 ? <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">วันนี้ยังไม่มีกิจกรรม</p> : <div className="space-y-1.5">{items.filter(x => x.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time)).map(x => <CalendarActivityRow key={x.id} item={x} onClick={() => openDetail(x)} />)}</div>}
      </section>
    </div>}
    {detail && <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"><div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"><div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{detail.title}</h2><button className="iconbtn" onClick={() => setDetail(null)}><X /></button></div><div className="space-y-3 text-sm"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-emerald-100 px-3 py-1">{detail.category}</span><span className="rounded-full bg-slate-100 px-3 py-1">{detail.status === "done" ? "Completed" : "Pending"}</span><span className="rounded-full bg-amber-100 px-3 py-1">{detail.priority}</span></div><p><b>Date:</b> {fmt(detail.date)}</p><p><b>Time:</b> {detail.time || "Not specified"} {detail.endTime ? "- " + detail.endTime : ""}</p><p><b>Location:</b> {detail.location || "Not specified"}</p><div className="rounded-xl bg-slate-50 p-3"><b>Details</b><p className="mt-1 whitespace-pre-wrap">{detail.note || "No additional details"}</p></div></div><div className="mt-5 grid grid-cols-2 gap-2"><button className="primary" onClick={() => openEdit(detail)}>Edit</button><button className="secondary" onClick={() => void toggle(detail)}>{detail.status === "done" ? "Reopen" : "Mark complete"}</button><button className="col-span-2 rounded-xl border border-red-200 px-4 py-3 font-semibold text-red-700" onClick={() => void remove(detail)}><Trash2 className="mr-2 inline" size={16}/>Delete activity</button></div></div></div>}
    {modal && <div className="fixed inset-0 z-30 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border-t-2 border-amber-300 bg-white p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{editing ? 'แก้ไขกิจกรรม' : 'เพิ่มกิจกรรมใหม่'}</h2><button className="iconbtn" onClick={() => setModal(false)}><X /></button></div>
        <div className="space-y-3">
          <label className="block text-sm font-medium">ชื่อกิจกรรม *</label>
          <div className="flex gap-2"><input className="field" autoFocus placeholder="ระบุสิ่งที่ต้องทำ..." value={draft.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} /><button className="secondary" title="บันทึกเสียงเป็นข้อความ" onClick={voice}><Mic /></button></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="mb-1 block text-sm">วันที่</label><input className="field" type="date" value={draft.date} onChange={e => setDraft(d => ({ ...d, date: e.target.value }))} /></div>
            <div><label className="mb-1 block text-sm">หมวดหมู่</label><select className="field" value={draft.category} onChange={e => setDraft(d => ({ ...d, category: e.target.value }))}>{categories.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><label className="mb-1 block text-sm">เวลาเริ่ม</label><input className="field" type="time" value={draft.time} onChange={e => setDraft(d => ({ ...d, time: e.target.value }))} /></div>
            <div><label className="mb-1 block text-sm">เวลาสิ้นสุด</label><input className="field" type="time" value={draft.endTime} onChange={e => setDraft(d => ({ ...d, endTime: e.target.value }))} /></div>
          </div>
          <div><label className="mb-1 block text-sm">ความสำคัญ</label><select className="field" value={draft.priority || 'normal'} onChange={e => setDraft(d => ({ ...d, priority: e.target.value as PlannerPriority }))}><option value="normal">ปกติ</option><option value="important">สำคัญ — เน้นสีแดง</option><option value="urgent">ด่วนมาก — สีแดงเข้ม</option></select></div>
          <div><label className="mb-1 block text-sm">สถานที่ / หน่วยงาน</label><input className="field" placeholder="ระบุสถานที่..." value={draft.location} onChange={e => setDraft(d => ({ ...d, location: e.target.value }))} /></div>
          <div><label className="mb-1 block text-sm">รายละเอียด / บันทึกเพิ่มเติม</label><textarea className="field min-h-24" placeholder="รายละเอียด..." value={draft.note} onChange={e => setDraft(d => ({ ...d, note: e.target.value }))} /></div>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => attach(e.target.files?.[0])} />
          <div className="flex flex-wrap items-center gap-2"><button className="secondary" onClick={() => fileRef.current?.click()}><ImagePlus size={17} /> แนบภาพ</button>{preview && <img src={preview} className="h-16 w-16 rounded-lg object-cover" alt="ภาพแนบ" />}</div>
          <div className="flex gap-2 pt-2"><button className="primary flex-1" disabled={busy} onClick={() => void save()}>{busy ? 'กำลังบันทึก' : 'บันทึกกิจกรรม'}</button>{editing && <button className="rounded-xl border border-red-200 px-4 text-red-600" onClick={() => void remove(items.find(x => x.id === editing)!)}><Trash2 /></button>}</div>
        </div>
      </div>
    </div>}
    <footer className="pb-3 text-center text-[10px] text-emerald-800/50">Ceo Planner • v{appVersion} • Asia/Bangkok</footer>
  </main>;
}

function ActivityMeta({ item, showDate = false }: { item: PlannerItem; showDate?: boolean }) {
  return <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[11px] leading-4 text-slate-600">
    {showDate && <span className="shrink-0 rounded bg-sky-100 px-1 font-semibold text-sky-800">{fmt(item.date)}</span>}
    <span className="inline-flex shrink-0 items-center gap-0.5"><Clock3 size={11} aria-hidden="true" />{item.time ? item.time + (item.endTime ? '–' + item.endTime : '') : 'ทั้งวัน'}</span>
    {item.location && <span className="flex min-w-0 items-center gap-0.5 text-red-700"><MapPin size={11} className="shrink-0" aria-hidden="true" /><span className="truncate">{item.location}</span></span>}
  </span>;
}

function CalendarActivityRow({ item, showDate = false, onClick }: { item: PlannerItem; showDate?: boolean; onClick: () => void }) {
  return <button type="button" aria-label={item.title} onClick={onClick} className="planner-activity flex min-h-11 w-full min-w-0 flex-col justify-center gap-0.5 rounded-lg border border-emerald-100 bg-white px-2 py-1 text-left">
    <span className="flex min-w-0 items-center gap-1.5 leading-4">
      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-emerald-950">{item.title}</span>
      <span className={'shrink-0 rounded-full px-1.5 text-[10px] font-semibold leading-[14px] ' + (item.status === 'done' ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-900')}>{item.status === 'done' ? 'เสร็จแล้ว' : 'รอดำเนินการ'}</span>
    </span>
    <ActivityMeta item={item} showDate={showDate} />
  </button>;
}

function Stat({ icon, label, value, onClick }: { icon: React.ReactNode; label: string; value: number; onClick: () => void }) {
  const tone = label === 'รอดำเนินการ'
    ? 'border-orange-300 bg-orange-50 text-orange-800'
    : label === 'เสร็จแล้ว'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
      : 'border-sky-300 bg-sky-50 text-sky-800';
  return <button type="button" onClick={onClick} className={'planner-stat flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left shadow-sm transition hover:shadow-md active:scale-[.98] sm:gap-3 sm:px-3 ' + tone}><div className="planner-stat-icon shrink-0" aria-hidden="true">{icon}</div><div className="min-w-0"><p className="text-lg font-bold leading-5 sm:text-xl">{value}</p><p className="truncate text-[10px] font-semibold sm:text-xs">{label}</p></div></button>;
}
function Nav({ active, icon, label, onClick }: { active: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return <button onClick={onClick} className={'flex min-w-14 flex-col items-center gap-1 px-2 py-1 text-[10px] ' + (active ? 'text-emerald-800' : 'text-slate-400')}>{icon}{label}</button>;
}
