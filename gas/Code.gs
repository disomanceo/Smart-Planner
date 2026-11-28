/** Smart-Planner Google Sheets Sync API. Deploy as Web app, execute as owner. */
const SPREADSHEET_ID = '1PrS7tMG3GWudvhz-0_izDBU-nDRndO3RSTUVIZxa9As';
const SHEET_NAME = 'กิจกรรม';
const HEADERS = ['syncId','id','title','date','time','endTime','category','location','note','status','priority','createdAt','updatedAt'];

function doGet() {
  return json_({ok:true, service:'Smart-Planner Sync API', version:'v0.0.5'});
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (payload.action !== 'sync' || !Array.isArray(payload.items)) throw new Error('Invalid sync payload');
    const targetSpreadsheetId = String(payload.spreadsheetId || SPREADSHEET_ID).trim();
    if (!targetSpreadsheetId || !/^[a-zA-Z0-9_-]{20,}$/.test(targetSpreadsheetId)) throw new Error('Invalid spreadsheetId');
    const ss = SpreadsheetApp.openById(targetSpreadsheetId);
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    let header = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
    HEADERS.forEach(name => {
      if (!header.includes(name)) {
        const col = sh.getLastColumn() + 1;
        sh.getRange(1, col).setValue(name);
        header.push(name);
      }
    });
    const colByName = Object.fromEntries(HEADERS.map(name => [name, header.indexOf(name) + 1]));
    const lastRow = sh.getLastRow();
    const rowBySyncId = new Map();
    if (lastRow > 1) {
      const syncCol = colByName.syncId;
      sh.getRange(2, syncCol, lastRow - 1, 1).getValues().forEach((row, i) => {
        if (row[0]) rowBySyncId.set(String(row[0]), i + 2);
      });
    }

    const syncedIds = [];
    payload.items.forEach(item => {
      if (!item.syncId) throw new Error('Missing syncId');
      const existingRow = rowBySyncId.get(String(item.syncId));
      let rowNumber = existingRow;
      if (!rowNumber) rowNumber = sh.getLastRow() + 1;
      HEADERS.forEach(name => {
        const value = item[name] == null ? '' : item[name];
        sh.getRange(rowNumber, colByName[name]).setValue(value);
      });
      rowBySyncId.set(String(item.syncId), rowNumber);
      syncedIds.push(String(item.syncId));
    });
    return json_({ok:true, received:payload.items.length, syncedIds});
  } catch (err) {
    return json_({ok:false, error:String(err)});
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
