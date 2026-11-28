/** Ceo Planner Google Sheets Sync API. Deploy as Web app, execute as owner. */
const SPREADSHEET_ID = '1PrS7tMG3GWudvhz-0_izDBU-nDRndO3RSTUVIZxa9As';
const SHEET_NAME = '\u0e01\u0e34\u0e08\u0e01\u0e23\u0e23\u0e21';
const HEADERS = ['syncId','id','title','date','time','endTime','category','location','note','status','priority','createdAt','updatedAt'];

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.action !== 'list') return json_({ok:true, service:'Ceo Planner Sync API', version:'v0.0.11'});
    const ss = SpreadsheetApp.openById(String(p.spreadsheetId || SPREADSHEET_ID).trim());
    const sh = ss.getSheetByName(SHEET_NAME);
    if (!sh || sh.getLastRow() < 2) return json_({ok:true, version:'v0.0.11', items:[]});
    const values = sh.getDataRange().getValues();
    const headers = values[0].map(String);
    const syncIdIndex = headers.indexOf('syncId');
    const tz = Session.getScriptTimeZone() || 'Asia/Bangkok';
    const items = syncIdIndex < 0 ? [] : values.slice(1).filter(row => row[syncIdIndex]).map(row => {
      const item = {};
      HEADERS.forEach(name => {
        const i = headers.indexOf(name);
        if (i >= 0) {
          const value = row[i];
          item[name] = value instanceof Date
            ? (name === 'date' ? Utilities.formatDate(value, tz, 'yyyy-MM-dd')
              : (name === 'time' || name === 'endTime') ? Utilities.formatDate(value, tz, 'HH:mm')
              : value.toISOString())
            : value;
        }
      });
      item.syncId = String(item.syncId || '');
      item.status = item.status === 'done' ? 'done' : 'pending';
      item.priority = ['normal','important','urgent'].includes(item.priority) ? item.priority : 'normal';
      item.synced = true;
      return item;
    });
    return json_({ok:true, items});
  } catch (err) { return json_({ok:false, error:String(err)}); }
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (payload.action !== 'sync' || !Array.isArray(payload.items)) throw new Error('Invalid sync payload');
    const targetId = String(payload.spreadsheetId || SPREADSHEET_ID).trim();
    if (!/^[a-zA-Z0-9_-]{20,}$/.test(targetId)) throw new Error('Invalid spreadsheetId');
    const ss = SpreadsheetApp.openById(targetId);
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    let header = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
    HEADERS.forEach(name => { if (!header.includes(name)) { const col = sh.getLastColumn() + 1; sh.getRange(1, col).setValue(name); header.push(name); } });
    const col = Object.fromEntries(HEADERS.map(name => [name, header.indexOf(name) + 1]));
    const rowById = new Map();
    if (sh.getLastRow() > 1) sh.getRange(2, col.syncId, sh.getLastRow() - 1, 1).getValues().forEach((r,i) => { if (r[0]) rowById.set(String(r[0]), i + 2); });
    const syncedIds = [];
    payload.items.forEach(item => {
      if (!item.syncId) throw new Error('Missing syncId');
      const rowNum = rowById.get(String(item.syncId)) || sh.getLastRow() + 1;
      HEADERS.forEach(name => sh.getRange(rowNum, col[name]).setValue(item[name] == null ? '' : item[name]));
      rowById.set(String(item.syncId), rowNum);
      syncedIds.push(String(item.syncId));
    });
    return json_({ok:true, version:'v0.0.11', received:payload.items.length, syncedIds});
  } catch (err) { return json_({ok:false, error:String(err)}); }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
