import { useMemo, useRef } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { PlannerItem } from './db';

export type CalendarMode = 'month' | 'list';

const moment = (key: string) => new Date(key + 'T00:00:00Z');
const dateKey = (d: Date) => d.toISOString().slice(0, 10);
const daysUntil = (key: string, today: string) => (moment(key).getTime() - moment(today).getTime()) / 86400000;
function proximityFor(days: number) {
  if (days < 0) return 'past';
  if (days === 0) return 'today';
  if (days <= 3) return 'near';
  if (days <= 7) return 'soon';
  return 'later';
}
const proximityLabels = [
  ['today', 'วันนี้'], ['near', 'อีก 1–3 วัน'], ['soon', 'อีก 4–7 วัน'], ['later', 'เกิน 7 วัน'], ['past', 'ที่ผ่านมา']
] as const;
const distanceLabel = (n: number) => n < 0 ? 'ผ่านมาแล้ว' : n === 0 ? 'วันนี้' : n === 1 ? 'พรุ่งนี้' : 'อีก ' + n + ' วัน';
const at = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day));
const monthLabel = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayLabel = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
const fullDayLabel = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

type CalendarProps = {
  items: PlannerItem[];
  today: string;
  selectedDate: string;
  mode: CalendarMode;
  holidayDates: string[];
  onSelectDate: (date: string) => void;
  onChangeMode: (mode: CalendarMode) => void;
  onToggleHoliday: (date: string) => void;
  onAdd: (date: string) => void;
  onOpen: (item: PlannerItem) => void;
};

export default function CalendarView({ items, today, selectedDate, mode, holidayDates, onSelectDate, onChangeMode, onToggleHoliday, onAdd, onOpen }: CalendarProps) {
  const month = selectedDate.slice(0, 7);
  const [year, monthNumber] = month.split('-').map(Number);
  const first = at(year, monthNumber - 1, 1);
  const offset = first.getUTCDay();
  const daysInMonth = at(year, monthNumber, 0).getUTCDate();
  const days = Array.from({ length: Math.ceil((daysInMonth + offset) / 7) * 7 }, (_, i) => at(year, monthNumber - 1, i - offset + 1));
  const start = useRef<{ x: number; y: number } | null>(null);
  const ignoreClickUntil = useRef(0);
  const byDate = useMemo(() => {
    const groups = new Map<string, PlannerItem[]>();
    for (const item of items) {
      const dateItems = groups.get(item.date) ?? [];
      dateItems.push(item);
      groups.set(item.date, dateItems);
    }
    for (const list of groups.values()) list.sort((a, b) => a.time.localeCompare(b.time) || a.title.localeCompare(b.title, 'th'));
    return groups;
  }, [items]);
  const dayItems = byDate.get(selectedDate) ?? [];
  const distance = daysUntil(selectedDate, today);
  const agendaProximity = proximityFor(distance);
  const monthGroups = [...byDate].filter(([key]) => key.startsWith(month + '-')).sort(([a], [b]) => a.localeCompare(b));
  const holidays = new Set(holidayDates);
  const weekendSelected = [0, 6].includes(moment(selectedDate).getUTCDay());
  const customHoliday = holidays.has(selectedDate);
  const addButton = <button className="cal-add" type="button" aria-label={'เพิ่มกิจกรรมวันที่ ' + fullDayLabel.format(moment(selectedDate))} onClick={() => onAdd(selectedDate)}><Plus size={16} aria-hidden="true" />เพิ่มกิจกรรม</button>;

  function moveMonth(amount: number) {
    const next = dateKey(at(year, monthNumber - 1 + amount, 1));
    onSelectDate(next.slice(0, 7) === today.slice(0, 7) ? today : next);
  }

  return <section className="cal-view" aria-labelledby="calendar-title">
    <div className="cal-titlebar">
      <div><h2 id="calendar-title">ปฏิทินกิจกรรม</h2><p>เลือกวันที่เพื่อดูแผนของวันนั้น</p></div>
      <div className="cal-switch" role="group" aria-label="รูปแบบมุมมอง">
        <button type="button" aria-pressed={mode === 'month'} onClick={() => onChangeMode('month')}>เดือน</button>
        <button type="button" aria-pressed={mode === 'list'} onClick={() => onChangeMode('list')}>รายการ</button>
      </div>
    </div>
    <div className="cal-columns">
      <section className="cal-panel cal-month" aria-labelledby="calendar-month">
        <div className="cal-month-controls">
          <div className="cal-pager">
            <button type="button" aria-label="เดือนก่อนหน้า" onClick={() => moveMonth(-1)}><ChevronLeft size={17} aria-hidden="true" /></button>
            <h3 id="calendar-month" aria-live="polite">{monthLabel.format(first)}</h3>
            <button type="button" aria-label="เดือนถัดไป" onClick={() => moveMonth(1)}><ChevronRight size={17} aria-hidden="true" /></button>
          </div>
          <button type="button" className="cal-today" onClick={() => onSelectDate(today)}>วันนี้</button>
        </div>
        {mode === 'month' ? <>
          <div className="cal-week" aria-hidden="true">{['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'].map(label => <span key={label}>{label}</span>)}</div>
          <div className="cal-grid" onTouchStart={event => {
            const touch = event.touches[0];
            if (event.touches.length === 1 && touch) start.current = { x: touch.clientX, y: touch.clientY };
            else start.current = null;
          }} onTouchCancel={() => { start.current = null; }} onTouchEnd={event => {
            const from = start.current, touch = event.changedTouches[0];
            start.current = null;
            if (!from || !touch) return;
            const dx = touch.clientX - from.x, dy = touch.clientY - from.y;
            if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.25) {
              ignoreClickUntil.current = Date.now() + 350;
              moveMonth(dx < 0 ? 1 : -1);
            }
          }}>
            {days.map(d => {
              const key = dateKey(d), count = byDate.get(key)?.length ?? 0;
              const off = [0, 6].includes(d.getUTCDay()) || holidays.has(key);
              const daysAway = daysUntil(key, today);
              return <button key={key} type="button" data-date={key} data-adjacent={!key.startsWith(month + '-')}
                data-holiday={off} data-proximity={proximityFor(daysAway)}
                aria-current={key === today ? 'date' : undefined} aria-pressed={key === selectedDate}
                aria-label={fullDayLabel.format(d) + (off ? ' วันหยุด' : '') + ' มี ' + count + ' กิจกรรม · ' + distanceLabel(daysAway)}
                onClick={event => { if (event.detail === 0 || Date.now() > ignoreClickUntil.current) onSelectDate(key); }}>
                <span>{d.getUTCDate()}</span>{count > 0 && <span className="cal-count">{count > 99 ? '99+' : count}</span>}
              </button>;
            })}
          </div>
          <div className="cal-legend">
            <span><i className="cal-key-selected" />วันที่เลือก</span>
            <span><i className="cal-key-today" />กรอบวันปัจจุบัน</span>
            <span><i className="cal-key-holiday" />วันหยุด</span>
          </div>
          <div className="cal-scale" aria-label="สีของป้ายจำนวนกิจกรรม">
            <strong>สีป้ายจำนวน</strong>
            {proximityLabels.map(([tone, label]) => <span key={tone} data-proximity={tone}><i aria-hidden="true" />{label}</span>)}
          </div>
        </> : <div className="cal-list" aria-label="กิจกรรมทั้งเดือน">
          {monthGroups.length === 0 ? <p className="cal-empty">เดือนนี้ยังไม่มีกิจกรรม</p> : monthGroups.map(([key, group]) => <section className="cal-list-day" key={key}>
            <button type="button" className="cal-list-date" aria-pressed={key === selectedDate} onClick={() => onSelectDate(key)}>{dayLabel.format(moment(key))}<span>{group.length} กิจกรรม</span></button>
            {group.map(item => <CalendarRow key={item.syncId} item={item} onClick={() => { onSelectDate(key); onOpen(item); }} />)}
          </section>)}
        </div>}
        {!weekendSelected && <div className="cal-date-tools">
          <button className="cal-holiday" type="button" aria-pressed={customHoliday}
            aria-label={(customHoliday ? 'ยกเลิกวันหยุดวันที่ ' : 'กำหนดเป็นวันหยุดวันที่ ') + fullDayLabel.format(moment(selectedDate))}
            onClick={() => onToggleHoliday(selectedDate)}>{customHoliday ? 'ยกเลิกวันหยุด' : 'กำหนดเป็นวันหยุด'}</button>
        </div>}
      </section>
      {dayItems.length > 0 ? <section className="cal-panel cal-agenda" data-proximity={agendaProximity} aria-labelledby="calendar-agenda">
        <div className="cal-agenda-header">
          <div className="cal-agenda-main" aria-live="polite">
            <p className="cal-kicker"><CalendarDays size={14} aria-hidden="true" />กำหนดการของวันที่เลือก</p><h3 id="calendar-agenda">{dayLabel.format(moment(selectedDate))}</h3>
            <div className="cal-agenda-meta">
              <span className="cal-agenda-count"><strong>{dayItems.length}</strong> กิจกรรม</span>
              <span className="cal-agenda-distance">{distanceLabel(distance)}</span>
              {(weekendSelected || customHoliday) && <span className="cal-agenda-dayoff">วันหยุด</span>}
            </div>
          </div>
          {addButton}
        </div>
        <div className="cal-events">{dayItems.map(item => <CalendarRow key={item.syncId} item={item} onClick={() => onOpen(item)} />)}</div>
        <p className="cal-agenda-footer">แตะรายการเพื่อเปิดรายละเอียด</p>
      </section> : <div className="cal-agenda-action">{addButton}</div>}
    </div>
  </section>;
}

function CalendarRow({ item, onClick }: { item: PlannerItem; onClick: () => void }) {
  const completed = item.status === 'done';
  return <button type="button" className="cal-event" data-tone={completed ? 'done' : item.priority === 'urgent' || item.priority === 'important' ? 'priority' : 'regular'}
    aria-label={[item.title, item.time || 'ทั้งวัน', item.location, completed ? 'เสร็จแล้ว' : 'รอดำเนินการ'].filter(Boolean).join(' · ')} onClick={onClick}>
    <span className="cal-event-time">{item.time || 'ทั้งวัน'}{item.time && item.endTime && <small>{item.endTime}</small>}</span>
    <span className="cal-event-copy"><strong>{item.title}</strong><small>{item.location || item.category || (completed ? 'เสร็จแล้ว' : 'รอดำเนินการ')}</small></span>
    {completed ? <Check size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
  </button>;
}
