# Smart-Planner

PWA วางแผนและติดตามกิจกรรมภาษาไทย / Asia-Bangkok

## v0.0.3
- Dashboard วันนี้, งานทั้งหมด, ปฏิทินรายเดือน
- เพิ่ม/แก้ไข/ลบ/ทำเสร็จ, ค้นหาข้อความ สถานที่ และหมวดหมู่
- ระดับความสำคัญปกติ/สำคัญ/ด่วน พร้อมสีเตือนตามระยะเวลาก่อนถึงกำหนด
- ธีมเขียว–ทองพร้อมลวดลายพื้นหลัง
- IndexedDB local-first; บันทึกลงเครื่องก่อนและซิงค์ Google Sheets อัตโนมัติเมื่อกำหนด Apps Script URL และออนไลน์
- แสดงการยืนยันซิงค์สำเร็จสีเขียว และคงรายการที่ยังซิงค์ไม่สำเร็จไว้ในเครื่อง
- ภาพแนบยังเก็บในเครื่อง ไม่ได้อัปโหลด Google Drive

## Google Sheets setup
1. เปิด Google Apps Script project ที่เชื่อมกับ Spreadsheet ID `1PrS7tMG3GWudvhz-0_izDBU-nDRndO3RSTUVIZxa9As`.
2. วางโค้ดล่าสุดจาก `gas/Code.gs` แล้วบันทึก
3. Deploy > Manage deployments > Edit (หรือ New deployment) > Web app; Execute as your account และกำหนดสิทธิ์เข้าถึงให้เหมาะสม
4. คัดลอก Web app URL ที่ลงท้ายด้วย `/exec` ไปวางในหน้า ตั้งค่า ของ Smart-Planner
5. ทดสอบด้วยข้อมูลตัวอย่างที่ไม่เป็นความลับก่อน

หมายเหตุ: การซิงค์จะเริ่มทำงานอัตโนมัติหลังตั้งค่า URL ที่ถูกต้องและเปิดอินเทอร์เน็ต ระบบจะเก็บข้อมูลลงอุปกรณ์ก่อนเสมอ หากออฟไลน์รายการจะรอซิงค์เมื่อกลับมาออนไลน์ ข้อมูลภาพแนบยังไม่ส่งขึ้น Drive

## Run locally
`npm install` then `npm run dev`; production check `npm run build`.

## ออกเวอร์ชันใหม่
- เพิ่มเลขเวอร์ชันทุกครั้งก่อนเผยแพร่ (`npm version <เลขเวอร์ชัน> --no-git-tag-version` จะอัปเดต `package.json` และ `package-lock.json`)
- ปรับ `VERSION` ให้ตรงกัน และบันทึกการเปลี่ยนแปลงใน `CHANGELOG.md` หัวและท้ายแอปอ่านเลขจาก `package.json` อัตโนมัติ

- หลังทดสอบเสร็จ ให้ติด Git tag ตามเลขรุ่น เช่น `v0.2.0` และ push tag พร้อมสาขา เพื่อระบุซอร์สของแต่ละรุ่น หากต้องย้อนเว็บให้เลือก Production deployment ของ commit จาก tag รุ่นที่ต้องการใน Cloudflare Pages โดยไม่แก้ข้อมูลกิจกรรม

## Cloudflare Pages
- GitHub: `disomanceo/Smart-Planner`
- Production branch: `master`
- Build command: `npm run build`
- Output directory: `dist`
