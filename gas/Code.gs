/** Smart-Planner Google Apps Script starter. Deploy as Web app, execute as you, access as required. */
const SPREADSHEET_ID = '1PrS7tMG3GWudvhz-0_izDBU-nDRndO3RSTUVIZxa9As';
const SHEET_NAME = 'กิจกรรม';
const HEADERS = ['id','title','date','time','endTime','category','location','note','status','createdAt','updatedAt'];
function doGet() { return json_({ok:true,service:'Smart-Planner Sync API',version:'v0.0.2'}); }
function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (payload.action !== 'sync' || !Array.isArray(payload.items)) throw new Error('Invalid sync payload');
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
    const values = sh.getDataRange().getValues();
    const idCol = values[0].indexOf('id');
    const rowById = new Map();
    for (let r=1; r<values.length; r++) rowById.set(String(values[r][idCol]), r+1);
    payload.items.forEach(item => {
      const row = HEADERS.map(k => item[k] == null ? '' : item[k]);
      const existing = rowById.get(String(item.id));
      if (existing) sh.getRange(existing,1,1,HEADERS.length).setValues([row]);
      else sh.appendRow(row);
    });
    return json_({ok:true,received:payload.items.length});
  } catch (err) { return json_({ok:false,error:String(err)}); }
}
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
