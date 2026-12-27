// Send matching tenders to your CRM, one lead per tender. Node.js 18 or later, no packages.
//
//   TENDER_API_KEY=... TENDER_API_SECRET=... CRM_URL=... CRM_TOKEN=... node crm_leads.mjs
//
// Run it every few hours with cron. Change toLead() to match the fields of your CRM.

const BASE = process.env.TENDER_API_BASE || 'https://tenderprocure.com/api/dist/v1';
const HOURS_BACK = 6; // set this a little longer than the gap between two runs

const FILTERS = {
  search_keywords: 'solar panel,solar pump',
  exclude_keywords: 'repair',
  min_value: '500000',
  updated_after: new Date(Date.now() - HOURS_BACK * 3600 * 1000).toISOString(),
  limit: '50',
};

const toLead = (t) => ({
  external_id: t.tender_procure_id, // your CRM must update, not duplicate, on this ID
  name: t.tender_title,
  account: t.organisation,
  amount: t.estimated_value,
  follow_up: t.closing_date,
  source_url: t.portal_url,
});

async function* matchingTenders() {
  for (let page = 1, more = true; more; page++) {
    const res = await fetch(`${BASE}/tenders?${new URLSearchParams({ ...FILTERS, page })}`, {
      headers: {
        'X-API-Key': process.env.TENDER_API_KEY,
        'X-API-Secret': process.env.TENDER_API_SECRET,
      },
    });
    if (!res.ok) throw new Error(`Tender API: HTTP ${res.status} ${(await res.json()).message}`);
    const { data } = await res.json();
    yield* data.tenders;
    more = data.pagination.hasNextPage;
  }
}

let sent = 0;
for await (const tender of matchingTenders()) {
  const res = await fetch(process.env.CRM_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CRM_TOKEN}` },
    body: JSON.stringify(toLead(tender)),
  });
  if (!res.ok) throw new Error(`CRM: HTTP ${res.status} for ${tender.tender_procure_id}`);
  sent++;
}
console.log(`${sent} leads sent`);
