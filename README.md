# Indian Tender API: working examples for GeM, CPPP, Railways and state tenders

Copy-and-run code for pulling Indian government tenders into a spreadsheet, a CRM or your own app, using the TenderProcure [Indian tender API](https://tenderprocure.com/tender-data-api). You write one HTTP request; it returns live tenders from 100+ government portals as JSON.

[![Request an API key](https://img.shields.io/badge/Request_an_API_key-tenderprocure.com-1f6feb?style=for-the-badge)](https://tenderprocure.com/tender-data-api?utm_source=github&utm_medium=referral&utm_campaign=readme_top#request-access-form)

**Need a key?** [Fill in the short request form](https://tenderprocure.com/tender-data-api?utm_source=github&utm_medium=referral&utm_campaign=readme_top#request-access-form) and tell us what you are building. We set up a key and secret for your project.

## Pick an example

| I want to | Example | Language |
|---|---|---|
| Get a CSV of new tenders every morning | [daily_tender_alert.py](examples/daily_tender_alert.py) | Python |
| Create a CRM lead for each matching tender | [crm_leads.mjs](examples/crm_leads.mjs) | Node.js |
| Keep a Google Sheet of open tenders | [google_sheets.gs](examples/google_sheets.gs) | Apps Script |

Every example needs a key and secret. For the Python and Node.js ones, set them once in your terminal:

```bash
export TENDER_API_KEY="your-key"
export TENDER_API_SECRET="your-secret"
```

No key yet? You can still check that the API is up:

```bash
curl https://tenderprocure.com/api/dist/v1/health
```

## 1. A CSV of new government tenders every morning (Python)

Say you sell CCTV systems in Gujarat and Maharashtra. This command saves every matching tender that was added or changed since you last ran it:

```bash
pip install requests
python examples/daily_tender_alert.py "cctv,surveillance camera" --state gujarat,maharashtra
```

```text
14 new or updated tenders saved to tenders-2026-12-27-0900.csv
```

The file opens in Excel, sorted by closing date, with closing times in IST. The script remembers its last run in `last_run.txt`. It relies on the `updated_after` filter, so a tender whose closing date was extended shows up again with the new date.

To run it at 9 am every day on a Linux server set to Indian time, add this to cron:

```text
0 9 * * * cd /path/to/repo && . ./keys.env && python3 examples/daily_tender_alert.py "cctv"
```

Put your two `export` lines in `keys.env`, and keep that file out of Git.

## 2. A CRM lead for every matching tender (Node.js)

[crm_leads.mjs](examples/crm_leads.mjs) reads tenders changed in the last six hours and posts each one to your CRM. You change one function to match your CRM's field names:

```js
const toLead = (t) => ({
  external_id: t.tender_procure_id,
  name: t.tender_title,
  account: t.organisation,
  amount: t.estimated_value,
  follow_up: t.closing_date,
});
```

Use `tender_procure_id` as the unique ID in your CRM and set the CRM to update a record that already exists. When a buyer extends the closing date, your sales team then sees the new date on the same lead, not a second one.

## 3. Open tenders in a Google Sheet (Apps Script)

This one needs no server:

1. In your sheet, open **Extensions > Apps Script** and paste in [google_sheets.gs](examples/google_sheets.gs).
2. Under **Project Settings > Script Properties**, add `TENDER_API_KEY` and `TENDER_API_SECRET`.
3. Change the keywords and state at the top, then run `refreshTenders`.
4. Add a daily time-driven trigger to refresh it each morning.

It fills a tab called "Tenders" with the 50 matching tenders that close soonest.

> **Building something else?** [Tell us about it](https://tenderprocure.com/tender-data-api?utm_source=github&utm_medium=referral&utm_campaign=readme_middle#request-access-form) and we will help you choose the right filters.

## Should you write a tender scraper instead?

GitHub has plenty of GeM and CPPP scrapers. One can be enough if you need a single portal, once, for a small project. It gets harder when:

- **You need more than one portal.** GeM, CPPP, IREPS and each state site have their own layouts, field names and date formats.
- **You need changes, not only new tenders.** Closing dates move. A scraper has to visit every open tender again to notice.
- **Someone depends on it.** When a portal changes its pages, your alerts stop until you fix the code.

With an API, that work is ours. Your request stays the same.

## Things to know before you build

These are the details that usually catch people out.

- **`estimated_value` is often `null`.** Many buyers do not publish it. A `min_value` filter still returns tenders without a value unless you add `show_na_amount=false`.
- **Times are in UTC.** A `closing_date` of `2027-01-12T09:30:00.000Z` is 3:00 pm in India. Convert it before you show it to anyone.
- **Amounts can arrive as text.** EMD comes back as `"120000.00"`. Turn it into a number before you compare.
- **Commas mean "or".** `search_keywords=printer,scanner` finds tenders with either word. To require a second word as well, add `within_search`.
- **Documents and fees need a second call.** The list gives you the tender and its eligibility conditions. `GET /tenders/{tender_procure_id}` adds the document links and fees.
- **`updated_after` goes back 30 days at most.** If your job has been off for longer, load your tenders again from the start.

## How many API calls will you need?

A key starts at 60 requests a minute and 5,000 a day, and one call returns up to 50 records.

| Project | Rough daily calls |
|---|---|
| Google Sheet refreshed once a day | 1 |
| CSV alert for one product, once a day | 1 to 5 |
| 100 customers, each with their own filters, checked 4 times a day | 400 to 800 |
| The same 100 customers, plus documents for 1,000 tenders | 1,400 to 1,800 |

If you reach a limit, the API answers with status 429 and a `Retry-After` header that says how many seconds to wait. Need more? Mention your volume in the [request form](https://tenderprocure.com/tender-data-api?utm_source=github&utm_medium=referral&utm_campaign=readme_limits#request-access-form).

## Questions

### Is there an API for Indian government tenders?

Yes. The TenderProcure [Indian tender API](https://tenderprocure.com/tender-data-api) covers GeM, CPPP, IREPS, and state, defence and PSU portals, 100+ in total. You search all of them with the same request.

### Can I get tender data in Excel or Google Sheets?

Yes. Example 1 writes a CSV that opens in Excel, and example 3 fills a Google Sheet directly.

### Can I download tender documents through the API?

Yes. The detail call for a tender returns the name and link of each document, such as the bid document and BOQ.

### Can I submit a bid with it?

No. The API only reads data. You bid on the official portal, and `portal_url` in each tender takes you to the source.

### Can I use it from a browser or mobile app?

Call it from your server and let your app talk to your server. Anyone can read a key that ships inside an app.

## Where to go next

- [Indian tender API](https://tenderprocure.com/tender-data-api): coverage, data fields and the request form
- [API documentation](https://tenderprocure.com/api-documentation): every endpoint, parameter and response field

## Get your Indian tender API key

[**Request API access**](https://tenderprocure.com/tender-data-api?utm_source=github&utm_medium=referral&utm_campaign=readme_bottom#request-access-form), write to [support@tenderprocure.com](mailto:support@tenderprocure.com?subject=Tender%20API%20access%20from%20GitHub) or call +91 88491 77221.

Found a problem in an example? Open an issue. Please never paste your key or secret into one.
