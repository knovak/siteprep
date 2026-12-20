"""Browser-free checks for the Festival Calendar compiler and refresh planner."""

import csv
import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import festival_calendar as calendar


class FestivalCalendarTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        self.place = {"city": "Test City", "country": "Test Country", "lat": 0, "lon": -15}
        (self.data / "places.json").write_text(json.dumps([self.place]))
        (self.data / "calendar.json").write_text('{"updated":"2027-12-01","nextId":10}')
        self.row = dict(name="Winter Arts", city="Test City", country="Test Country",
                        region="Europe", kind="Film", timing="29 Dec – 3 Jan", status="Published",
                        start="2027-12-29", end="2028-01-03", days="6", months="2027-12, 2028-01",
                        note="", url="https://example.com/", id="F0001", checked="2027-11-30")

    def compile(self, *rows):
        with (self.data / "festivals.csv").open("w", newline="") as file:
            writer = csv.writer(file)
            writer.writerow(calendar.HEADERS)
            for row in rows:
                writer.writerow(row[key] for key in calendar.KEYS)
        return calendar.read_calendar(self.data)

    def test_year_rollover_and_discovery(self):
        first = self.compile(self.row)
        self.assertEqual(len(first["months"]), 13)
        self.assertEqual(first["months"][-1], "2028-12")
        january = calendar.plan(first, date(2028, 1, 1))
        self.assertEqual(january["newMonths"], ["2029-01"])
        self.assertEqual(january["priorYearLeads"]["2029-01"], ["F0001"])
        self.assertEqual(january["carryOver"], ["F0001"])
        self.assertEqual(january["upcoming"], ["F0001"])
        self.assertEqual(calendar.plan(first, date(2028, 2, 1))["expired"], ["F0001"])

    def test_leap_day_split_runs_and_approximate_months(self):
        split = dict(self.row, timing="28–29 Feb & 3 Mar", start="2028-02-28", end="2028-03-03",
                     days="3", months="2028-02, 2028-03", note="Separate runs.")
        estimate = dict(self.row, id="F0002", status="2028 window", start="", end="", days="",
                        months="2028-12", timing="Dec")
        a, b = self.compile(split, estimate)["festivals"]
        self.assertEqual(a["days"], 3)
        self.assertIsNone(b["days"])
        self.assertEqual(b["lat"], 0)

    def test_trip_includes_both_tenth_days_and_festivals_already_underway(self):
        data = self.compile(self.row)
        for day, expected in [("2027-12-18", 0), ("2027-12-19", 1), ("2028-01-01", 1),
                              ("2028-01-13", 1), ("2028-01-14", 0)]:
            with self.subTest(day=day):
                visit = date.fromisoformat(day)
                result = calendar.trip_candidates(data, "test country", visit, visit)
                self.assertEqual(len(result["dated"]), expected)
                self.assertEqual(result["verifyTiming"], [])
        with self.assertRaisesRegex(ValueError, "departure"):
            calendar.trip_candidates(data, "Test Country", date(2028, 1, 2), date(2028, 1, 1))

    def test_trip_outside_catalog_coverage(self):
        data = self.compile(self.row)
        result = calendar.trip_candidates(data, "Unlisted", date(2027, 12, 20), date(2027, 12, 29))
        self.assertFalse(result["countryListed"])
        self.assertEqual(result["dated"], [])
        self.assertEqual(result["verifyTiming"], [])

    def test_trip_separates_possible_matches_and_uncovered_months(self):
        estimate = dict(self.row, status="Usual timing", start="", end="", days="",
                        months="2027-12", timing="Dec")
        provisional = dict(self.row, id="F0002", name="Film week", status="Provisional")
        split = dict(self.row, id="F0003", name="Concerts", timing="29 Dec & 3 Jan",
                     days="2", note="Separate concerts.")
        data = self.compile(estimate, provisional, split,
                            dict(estimate, id="F0004", months="2028-02", timing="Feb"))
        data["festivals"].append(dict(data["festivals"][0], country="Elsewhere"))
        result = calendar.trip_candidates(data, "Test Country", date(2027, 12, 1), date(2027, 12, 27))
        self.assertTrue(result["countryListed"])
        self.assertEqual(result["outsideCalendar"], ["2027-11"])
        self.assertEqual(result["dated"], [])
        self.assertEqual([r["id"] for r in result["verifyTiming"]], ["F0001", "F0002", "F0003"])

    def test_invalid_rows_and_missing_places(self):
        for change in ({"days": "5"}, {"end": "2028-02-30"}, {"months": "2028-01"},
                       {"city": "Missing City"}, {"status": "Usual timing"}, {"id": "F0010"},
                       {"url": "javascript:alert(1)"}, {"url": "https://person@example.com/"},
                       {"name": "=formula"}, {"checked": "2028-01-01"}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                self.compile(dict(self.row, **change))

    def test_duplicate_id_or_edition(self):
        with self.assertRaisesRegex(ValueError, "duplicate ID"):
            self.compile(self.row, dict(self.row, name="Another Festival"))
        with self.assertRaisesRegex(ValueError, "duplicate edition"):
            self.compile(self.row, dict(self.row, id="F0002", name="WINTER ARTS"))


if __name__ == "__main__":
    unittest.main()
