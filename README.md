# Smart-Planner

PWA วางแผนและติดตามกิจกรรม ภาษาไทย / Asia-Bangkok

## v0.0.2
- Dashboard วันนี้, งานทั้งหมด, ปฏิทินรายเดือน
- เพิ่ม/แก้ไข/ลบ/ทำเสร็จ, ค้นหาข้อความ สถานที่ และหมวดหมู่
- แนบภาพต้นฉบับ, ป้อนชื่อกิจกรรมด้วยเสียงเมื่อเบราว์เซอร์รองรับ
- IndexedDB local-first และ PWA service worker สำหรับ app shell/offline launch
- เตรียม Google Sheets sync ผ่าน Apps Script (ดู gas/Code.gs)

## Run locally
`npm install` then `npm run dev`; production check `npm run build`.

## Google Sheets setup
1. Open the spreadsheet with ID `1PrS7tMG3GWudvhz-0_izDBU-nDRndO3RSTUVIZxa9As`.
2. Create an Apps Script project and paste `gas/Code.gs`.
3. Deploy > New deployment > Web app. Execute as your account; choose the access policy appropriate for your intended users.
4. Copy the Web app `/exec` URL into Settings in Smart-Planner.
5. Test using non-sensitive sample records first. Do not place API keys or secrets in this public repository.

Note: the app stores data locally by default. Cross-device synchronization is not active until the Apps Script endpoint is deployed and tested. Image blobs currently remain local and are not uploaded to Drive.

## Cloudflare Pages (Git integration)
- GitHub repository: `disomanceo/Smart-Planner`
- Production branch: `master`
- Build command: `npm run build`
- Build output directory: `dist`
- Framework preset: Vite (or None with the same build settings)

Connect the GitHub repository through Cloudflare Workers & Pages > Create application > Pages > Connect to Git. Cloudflare will build/deploy on future pushes.
