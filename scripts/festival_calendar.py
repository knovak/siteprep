#!/usr/bin/env python3
"""Validate the Festival Calendar, build its JSON, find trip candidates or plan a refresh."""

import argparse
import csv
import json
import re
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

DATA = Path(__file__).resolve().parents[1] / "decks/festival-calendar/data"
HEADERS = [
    "Festival", "City or area", "Country or territory", "Region", "Art form",
    "Timing", "Date status", "Start", "End", "Days", "Months", "Note",
    "Source URL", "ID", "Checked",
]
KEYS = [
    "name", "city", "country", "region", "kind", "timing", "status", "start",
    "end", "days", "months", "note", "url", "id", "checked",
]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def iso_date(value):
    parsed = date.fromisoformat(value)
    require(parsed.isoformat() == value, f"expected YYYY-MM-DD, got {value!r}")
    return parsed


def month_number(day):
    return day.year * 12 + day.month - 1


def months_from(day, count=13):
    first = month_number(day)
    return [f"{n // 12:04d}-{n % 12 + 1:02d}" for n in range(first, first + count)]


def read_places(path):
    places = {}
    for place in json.loads(path.read_text(encoding="utf-8")):
        key = (place["city"], place["country"])
        require(key not in places, f"duplicate place {key}")
        for field, limit in (("lat", 90), ("lon", 180)):
            value = place[field]
            require(type(value) in (float, int) and -limit <= value <= limit,
                    f"invalid {field} for {key}")
        require(isinstance(place.get("anchor", ""), str), f"invalid anchor for {key}")
        places[key] = {k: place[k] for k in ("lat", "lon", "anchor") if k in place}
    return places


def parse_row(values, updated, window, places):
    require(len(values) == len(HEADERS), f"expected {len(HEADERS)} columns")
    for field, value in zip(HEADERS, values):
        require(value == value.strip() and not re.search(r"[\r\n]", value)
                and not value.startswith(("=", "+", "-", "@")),
                f"unexpected whitespace or formula in {field}")
        if field not in ("Start", "End", "Days", "Note"):
            require(value, f"missing {field}")
    row = dict(zip(KEYS, values))
    require(re.fullmatch(r"F(?:[0-9]{4}|[1-9][0-9]{4,})", row["id"]), "invalid ID")
    require(iso_date(row["checked"]) <= updated, "Checked is after the calendar update")
    link = urlsplit(row["url"])
    require(link.scheme == "https" and link.hostname and link.username is None
            and not re.search(r"[\s\\]", row["url"]), "expected a public HTTPS source URL")

    months = [m.strip() for m in row["months"].split(",")]
    require(months == sorted(set(months)) and all(
        re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", m) for m in months),
        "Months must be distinct YYYY-MM values in chronological order")
    require(set(months).intersection(window), "no overlap with the calendar window")
    row["months"] = months

    if row["status"] in ("Published", "Provisional"):
        start, end = iso_date(row["start"]), iso_date(row["end"])
        days = int(row["days"])
        span = (end - start).days + 1
        require(0 < days <= span, "invalid date range or duration")
        require(days == span or ("&" in row["timing"] and row["note"]),
                "explain separate runs in Timing (use &) and Note")
        require(months == months_from(start, month_number(end) - month_number(start) + 1),
                "Months must include every month from Start through End")
        row["days"] = days
    else:
        require(row["status"] == "Usual timing" or
                (len({m[:4] for m in months}) == 1 and row["status"] == months[0][:4] + " window"),
                "invalid Date status or edition year")
        require(not any(row[k] for k in ("start", "end", "days")),
                "leave Start, End and Days blank for estimated months")
        row["days"] = None

    place = (row["city"], row["country"])
    require(place in places, f"missing coordinates for {place}")
    row.update(places[place])
    return row


def read_calendar(directory=DATA):
    metadata = json.loads((directory / "calendar.json").read_text(encoding="utf-8"))
    updated = iso_date(metadata["updated"])
    window = months_from(updated)
    places = read_places(directory / "places.json")
    festivals, ids, editions = [], set(), set()
    with (directory / "festivals.csv").open(encoding="utf-8-sig", newline="") as file:
        reader = csv.reader(file, strict=True)
        require(next(reader, None) == HEADERS, "unexpected festivals.csv header")
        for values in reader:
            try:
                row = parse_row(values, updated, window, places)
                require(row["id"] not in ids, f"duplicate ID {row['id']}")
                require(0 < int(row["id"][1:]) < metadata["nextId"], "check ID and nextId")
                ids.add(row["id"])
                key = tuple(row[k].casefold() for k in ("name", "city", "country"))
                for month in row["months"]:
                    require((key, month) not in editions, f"duplicate edition of {row['name']}")
                    editions.add((key, month))
                festivals.append(row)
            except ValueError as error:
                raise ValueError(f"festivals.csv line {reader.line_num}: {error}") from error
    require(festivals, "empty festival calendar")
    return {"updated": updated.isoformat(), "months": window, "festivals": festivals}


def plan(calendar, as_of):
    """List IDs for research. Previous editions are leads, never new dates."""
    target = months_from(as_of)
    added = [m for m in target if m not in calendar["months"]]
    result = {
        "previousUpdate": calendar["updated"], "asOf": as_of.isoformat(),
        "months": target, "newMonths": added,
        "priorYearLeads": {m: [] for m in added},
        "expired": [], "carryOver": [], "upcoming": [], "uncertain": [], "rotation": [],
    }
    for row in calendar["festivals"]:
        ident, months = row["id"], set(row["months"])
        for month in added:
            if f"{int(month[:4]) - 1}{month[4:]}" in months:
                result["priorYearLeads"][month].append(ident)
        if not months.intersection(target):
            result["expired"].append(ident)
            continue
        if min(months) < target[0]:
            result["carryOver"].append(ident)
        if months.intersection(target[:3]):
            result["upcoming"].append(ident)
        elif row["status"] != "Published":
            result["uncertain"].append(ident)
        elif int(ident[1:]) % 12 == as_of.month - 1:
            result["rotation"].append(ident)
    return result


def trip_candidates(calendar, country, arrival, departure):
    """Keep the whole country for local spellings, regional festivals and side trips."""
    require(arrival <= departure, "departure precedes arrival")
    first, last = arrival - timedelta(days=10), departure + timedelta(days=10)
    months = months_from(first, month_number(last) - month_number(first) + 1)
    rows = [r for r in calendar["festivals"] if r["country"].casefold() == country.casefold()]
    result = {"countryListed": bool(rows), "from": first.isoformat(), "through": last.isoformat(),
              "outsideCalendar": [m for m in months if m not in calendar["months"]],
              "dated": [], "verifyTiming": []}
    for row in rows:
        if not row["start"]:
            if any(month in months for month in row["months"]):
                result["verifyTiming"].append(row)
        elif row["start"] <= result["through"] and row["end"] >= result["from"]:
            # Only the outer bounds of split runs are machine-readable.
            span = (iso_date(row["end"]) - iso_date(row["start"])).days + 1
            key = "dated" if row["status"] == "Published" and row["days"] == span else "verifyTiming"
            result[key].append(row)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--output", type=Path, help="write the validated JSON to FILE", metavar="FILE")
    mode.add_argument("--plan", nargs="?", const="today", metavar="YYYY-MM-DD",
                      help="print refresh priorities for a date (default today in Los Angeles)")
    mode.add_argument("--trip", nargs=3, metavar=("COUNTRY", "ARRIVAL", "DEPARTURE"),
                      help="find festival candidates within 10 days of a stay (YYYY-MM-DD)")
    args = parser.parse_args()
    try:
        calendar = read_calendar()
        if args.trip:
            country, arrival, departure = args.trip
            matches = trip_candidates(calendar, country, iso_date(arrival), iso_date(departure))
            print(json.dumps(matches, ensure_ascii=False, indent=2))
            return
        if args.plan:
            day = (datetime.now(ZoneInfo("America/Los_Angeles")).date()
                   if args.plan == "today" else iso_date(args.plan))
            require(day.isoformat() >= calendar["updated"], "refresh date precedes last update")
            print(json.dumps(plan(calendar, day), indent=2))
            return
        if args.output:
            args.output.write_text(json.dumps(calendar, ensure_ascii=False, separators=(",", ":"))
                                   + "\n", encoding="utf-8")
        months = calendar["months"]
        print(f"Festival Calendar: {len(calendar['festivals'])} festivals, {months[0]} to {months[-1]}")
    except (OSError, csv.Error, KeyError, TypeError, ValueError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
