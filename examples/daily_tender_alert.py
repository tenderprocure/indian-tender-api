"""Save government tenders added or changed since the last run to a CSV file.

    pip install requests
    export TENDER_API_KEY=... TENDER_API_SECRET=...
    python daily_tender_alert.py "cctv,surveillance camera" --state gujarat,maharashtra
"""
import argparse
import csv
import os
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

BASE = os.environ.get("TENDER_API_BASE", "https://tenderprocure.com/api/dist/v1")
IST = timezone(timedelta(hours=5, minutes=30))
LAST_RUN = Path("last_run.txt")
COLUMNS = ["tender_procure_id", "tender_no", "tender_title", "organisation", "state",
           "closing_date", "estimated_value", "emd_total_amount", "portal", "portal_url"]

session = requests.Session()
session.headers.update({
    "X-API-Key": os.environ["TENDER_API_KEY"],
    "X-API-Secret": os.environ["TENDER_API_SECRET"],
})


def get(path, params):
    while True:
        res = session.get(BASE + path, params=params, timeout=30)
        if res.status_code == 429:  # rate limit: wait as long as the API asks
            time.sleep(int(res.headers.get("Retry-After", 60)))
            continue
        res.raise_for_status()
        return res.json()["data"]


def to_ist(value):
    if not value:
        return ""
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(IST).strftime("%d %b %Y %H:%M")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("keywords", help="comma-separated; a tender needs to match only one")
    parser.add_argument("--state", help="comma-separated states")
    args = parser.parse_args()

    started = datetime.now(timezone.utc)
    since = LAST_RUN.read_text().strip() if LAST_RUN.exists() else (started - timedelta(days=1)).isoformat()

    found, page = {}, 1
    while True:
        data = get("/tenders", {
            "search_keywords": args.keywords,
            "state": args.state,
            "updated_after": since,
            "limit": 50,
            "page": page,
        })
        found.update({t["tender_procure_id"]: t for t in data["tenders"]})
        if not data["pagination"]["hasNextPage"]:
            break
        page += 1

    if found:
        filename = f"tenders-{started.astimezone(IST):%Y-%m-%d-%H%M}.csv"
        with open(filename, "w", newline="", encoding="utf-8-sig") as f:  # utf-8-sig: Excel reads it correctly
            writer = csv.DictWriter(f, COLUMNS, extrasaction="ignore")
            writer.writeheader()
            for t in sorted(found.values(), key=lambda t: t.get("closing_date") or "9999"):
                writer.writerow({**t, "closing_date": to_ist(t.get("closing_date"))})
        print(f"{len(found)} new or updated tenders saved to {filename}")
    else:
        print("No new or updated tenders")

    # Saved only after everything worked, with 5 minutes of overlap so nothing is missed
    LAST_RUN.write_text((started - timedelta(minutes=5)).isoformat())


if __name__ == "__main__":
    main()
