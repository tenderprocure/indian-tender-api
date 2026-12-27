// Fill a Google Sheet with open tenders. In the sheet: Extensions > Apps Script, paste this file,
// then add TENDER_API_KEY and TENDER_API_SECRET under Project Settings > Script Properties.
// To refresh it every morning, add a daily time-driven trigger for refreshTenders.

const FILTERS = {
  search_keywords: 'housekeeping,manpower',
  state: 'delhi',
  sort_by: 'closing_date',
  sort_order: 'asc',
  limit: 50,
};
const COLUMNS = ['tender_no', 'tender_title', 'organisation', 'closing_date', 'emd_total_amount', 'estimated_value', 'portal_url'];

function refreshTenders() {
  const keys = PropertiesService.getScriptProperties();
  const query = Object.entries(FILTERS).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const response = UrlFetchApp.fetch(`https://tenderprocure.com/api/dist/v1/tenders?${query}`, {
    headers: {
      'X-API-Key': keys.getProperty('TENDER_API_KEY'),
      'X-API-Secret': keys.getProperty('TENDER_API_SECRET'),
    },
  });

  const { tenders } = JSON.parse(response.getContentText()).data;
  const rows = tenders.map((t) => COLUMNS.map((c) => (c === 'closing_date' && t[c] ? new Date(t[c]) : t[c] ?? '')));

  const book = SpreadsheetApp.getActive();
  const sheet = book.getSheetByName('Tenders') || book.insertSheet('Tenders');
  sheet.clearContents();
  sheet.getRange(1, 1, rows.length + 1, COLUMNS.length).setValues([COLUMNS, ...rows]);
}
