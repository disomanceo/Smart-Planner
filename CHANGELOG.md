## v0.2.4 - 2026-12-06
- แปลป๊อปอัปรายละเอียดกิจกรรม ปุ่ม สถานะ ความสำคัญ ข้อความเมื่อไม่มีข้อมูล และข้อความยืนยันการลบเป็นภาษาไทย

## v0.2.3 - 2026-12-06
- เน้นป้ายพรุ่งนี้ของกิจกรรมที่ยังไม่เสร็จในหน้า ทั้งหมด ด้วยแสงกะพริบเบา ๆ 3 ครั้ง และคงป้ายสีส้มหลังเอฟเฟกต์จบ
- ไม่เล่นแอนิเมชันเมื่ออุปกรณ์ตั้งค่าให้ลดการเคลื่อนไหว

## v0.2.2 - 2026-12-06
- วันที่เลือกที่ไม่มีกิจกรรมแสดงเฉพาะปุ่มเพิ่มกิจกรรม โดยใส่วันที่เลือกไว้ให้
- ย้ายการตั้งวันหยุดไปไว้ใต้ปฏิทิน เพื่อให้ยังใช้งานได้แม้วันนั้นจะไม่มีรายการ

## v0.2.1 - 2026-12-06
- เน้นแผงกำหนดการของวันที่เลือกด้วยเส้นสีและป้ายระยะเวลา
- แยกสีป้ายจำนวนกิจกรรมเป็นวันนี้ (แดง), อีก 1–3 วัน (ส้ม), อีก 4–7 วัน (เหลือง), เกิน 7 วัน (เขียวอ่อน) และย้อนหลัง (เทา)

## v0.2.0 - 2026-12-06
- ปรับปฏิทินตาม mockup: วันที่เลือกและกำหนดการอยู่หน้าเดียวกัน มุมมองเดือน/รายการ และปุ่มกลับมาวันนี้
- แสดงจำนวนกิจกรรมรายวันและเพิ่มกิจกรรมโดยใส่วันที่เลือกให้ล่วงหน้า คงการปัดเปลี่ยนเดือนและการตั้งวันหยุด

## v0.1.0 - 2026-12-06
- ปรับธีมเขียว–ทองด้วยลายกราฟิกและพื้นหลังไล่สี โดยคงหัวแอปและรายการสองบรรทัดแบบกระชับ
- ทำกรอบค้นหาให้ชัด มีปุ่มล้างคำค้นหา และตัดหัวข้อ All activities ที่ซ้ำออก
- ใช้เวอร์ชันจาก package.json ทั้งหัวและท้ายแอป

## v0.0.22 - 2026-11-29
- Add Cloudflare Push Worker with VAPID Web Push delivery and one-minute scheduled checks against the shared Google Sheets activity list.
- Add per-device push subscription registration, unsubscribe, server-side test notification, and Service Worker push display/click handling.
- Send reminders 1 day, 30 minutes, and 15 minutes before pending activities; deduplicate each reminder and remove expired subscriptions.
- Preserve existing Google Sheets activity data and keep browser-only reminders as fallback when Push is not enabled.

## v0.0.21 - 2026-11-29
- Add browser notifications for activity reminders 1 day, 30 minutes, and 15 minutes before start time.
- Add notification permission controls and a test-notification button in Settings.
- Reminder checks run while the app is active/in the browser; server push for fully closed-app delivery remains a separate backend enhancement.

## v0.0.20 - 2026-11-29
- Highlight today's date in the monthly calendar with a gold outline, subtle shadow, and วันนี้ label.

## v0.0.19 - 2026-11-29
- Remove calendar date checkbox overlays; holiday marking is now managed from the selected date popup.
- Tapping a date opens a popup with that day’s activities, holiday controls, and an add-activity action.
- Add horizontal swipe navigation between months on touch devices while retaining the previous/next buttons.

## v0.0.18 - 2026-11-28
- Selecting a calendar date now displays that day’s activities below the calendar; adding an activity is a separate action.
- Add animated orange indicators for 1–2 activities and red indicators for 3 or more activities.
- Automatically style Saturdays and Sundays as grey holidays; weekend holiday checkboxes are locked, while custom weekday holidays remain editable.

## v0.0.17 - 2026-11-28
- Add selectable holiday dates to the calendar; holiday days display in grey and can be unchecked to restore normal styling.
- Persist holiday selections on the current device without modifying activity records or Google Sheets data.

## v0.0.16 - 2026-11-28
- Remove 30-second background sync polling and visibility-change syncs.
- Sync once when the app opens, after activity saves/edits/status changes/deletes, and retry pending changes when the device reconnects.
- Saving display settings no longer triggers an unnecessary Google Sheets sync.

## v0.0.15 - 2026-11-28
- Tap a calendar date to open a new activity form with that date preselected.
- Show all activities for the currently viewed month below the calendar, sorted by date and time.

## v0.0.14 - 2026-11-28
- Show the active status filter in the activity list heading.

## v0.0.13 - 2026-11-28
- Polish dashboard filter labels and card click targets.

## v0.0.12 - 2026-11-28
- Fix cross-device sync using one fixed Google Sheets database, automatic refresh and read-after-write verification.
- Add replicated soft-delete tombstones to prevent deleted activities from reappearing on other devices.
- Add activity detail view with edit, complete and delete actions; make dashboard cards clickable and compact the header.

## v0.0.11 - 2026-11-28
- Deploy Google Apps Script v0.0.11 with bidirectional Google Sheets list and upsert support.
- Normalize date and time values using the Asia/Bangkok timezone; preserve existing sheet data and legacy columns.
- Verify successful pull and push of existing planner activities.

# Changelog

## v0.0.10 — 2026-11-28
- ตัดแผงยินดีต้อนรับออกจากหน้าแรก ลดความรก
- ปรับการ์ดสรุปให้กะทัดรัดและใช้สีแยกสถานะชัดเจน
- ย้ายสถานะออนไลน์และการซิงค์ไปมุมขวาบนของแถบหัวแอป
- เน้นวันที่ด้วยสีฟ้าและสัญลักษณ์สถานที่ด้วยสีแดง
- แตะวันที่ในปฏิทินเพื่อแสดงรายละเอียดกิจกรรมใต้ปฏิทิน โดยไม่เปลี่ยนหน้า


## v0.0.9 — 2026-11-28
- เพิ่มเครดิต By ผอ.สุธน ใต้ชื่อ Ceo Planner
- ปรับการซิงค์เป็นสองทาง ดึงข้อมูลจาก Google Sheets มารวมกับข้อมูลในอุปกรณ์ และใช้เวลาแก้ไขล่าสุดตัดสินกรณีข้อมูลซ้ำ
- อัปเดต Apps Script API ให้รองรับการอ่านรายการกลางและส่งข้อมูลกลับ


## v0.0.8 — 2026-11-28
- เพิ่มไอคอน Ceo Planner โทนเขียว-ทอง สำหรับหน้าเว็บและติดตั้งบนหน้าจอมือถือ (PWA)
- ตั้งค่าไอคอนใหม่ใน Web App Manifest และ favicon

## v0.0.7 — 2026-11-28
- ปรับเลขเวอร์ชันในส่วนหัวและท้ายหน้าให้ตรงกับเวอร์ชันแอป

## v0.0.6 — 2026-11-28
- กำหนด Apps Script Web App URL ของ Ceo Planner เป็นค่าเริ่มต้น เพื่อให้ซิงค์ Google Sheets ได้ทันทีหลังเปิดใช้
- ปรับข้อความสถานะการเชื่อมต่อให้ตรงกับ Apps Script v0.0.5
- แก้เลขเวอร์ชันบริเวณท้ายหน้าให้แสดง v0.0.6

## v0.0.5 — 2026-11-28
- เพิ่มการแก้ไขหัวข้อและข้อความอธิบายหน้าแรกได้จากหน้าตั้งค่า พร้อมบันทึกค่าบนอุปกรณ์
- เพิ่มช่องกำหนด Google Spreadsheet ID เอง และส่ง ID ที่ตั้งค่าไปยัง Apps Script
- เมื่อเปลี่ยนชีต ระบบทำเครื่องหมายกิจกรรมในเครื่องเพื่อซิงค์ไปยังชีตใหม่ โดยไม่ลบข้อมูลในชีตเดิม
- ปรับ Apps Script ให้เปิด Spreadsheet ตาม ID ที่ได้รับจากแอป พร้อมตรวจสอบรูปแบบ ID


## v0.0.4 — 2026-11-28
- ปรับ Dashboard เป็นธีมเขียวเข้ม–ทองตามภาพอ้างอิง รองรับหน้าจอคอมพิวเตอร์และมือถือ
- เปลี่ยนชื่อผลิตภัณฑ์เป็น Ceo Planner ในส่วนหัวเว็บ ชื่อหน้า และ PWA manifest
- เพิ่มแผงต้อนรับและปรับการ์ดสถิติให้สอดคล้องกับอัตลักษณ์ใหม่

## v0.0.3 — 2026-11-28
- เพิ่มซิงค์ Google Sheets อัตโนมัติหลังบันทึก/แก้ไข/เปลี่ยนสถานะ และเมื่อกลับมาออนไลน์
- เพิ่มรหัส syncId เฉพาะรายการและการยืนยันรายการที่ซิงค์สำเร็จ
- เพิ่มระดับความสำคัญ ปกติ / สำคัญ / ด่วนมาก และสีเตือนตามระยะเวลา
- ปรับธีมเป็นเขียว–ทอง

## v0.0.2 — 2026-11-28
- เพิ่ม PWA และใช้งานออฟไลน์กับ app shell
- เพิ่มหน้า วันนี้ / ทั้งหมด / ปฏิทิน / ตั้งค่า
- เพิ่มกิจกรรม วันที่ เวลา หมวดหมู่ สถานที่ รายละเอียด ภาพแนบ ค้นหา แก้ไข ลบ และทำเครื่องหมายเสร็จ
- เพิ่มการกรอกด้วยเสียง และ IndexedDB เป็นที่เก็บข้อมูลหลักบนอุปกรณ์
