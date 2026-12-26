"""Checks for inputs, outputs and date ranges. Uses only made-up events and temporary folders.

    python3 test/test_planner.py

PDF checks are skipped when reportlab is not installed. Nothing else needs it.
"""

from datetime import date
from importlib.util import find_spec
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

SKILL = Path(__file__).resolve().parents[1]
SCRIPT = SKILL / "scripts/planner.py"
SAMPLE = SKILL / "examples/sample_events.csv"
EVENTS = "Porto trip,2027-04-10,2027-04-14,firm\nTrade fair,2027-05-03,2027-05-07,soft\n"
YEAR = ("--calendar-year", "2027")
HAS_PDF = find_spec("reportlab") is not None


class PlannerTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="years planner ")
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.cwd = self.root / "cwd"
        self.cwd.mkdir()

    def run_cli(self, *args, stdin=None, code=0, python=()):
        run = subprocess.run([sys.executable, "-B", *python, str(SCRIPT), *map(str, args)],
                             cwd=self.cwd, input=stdin, capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(run.returncode, code, run.stderr)
        return run

    def files(self):
        return sorted(p.relative_to(self.root).as_posix() for p in self.root.rglob("*") if p.is_file())

    def test_reads_and_writes_only_the_named_files(self):
        source = self.root / "in put/events.csv"
        target = self.root / "some where/year.html"
        source.parent.mkdir()
        target.parent.mkdir()
        source.write_text(EVENTS)
        self.run_cli("--events", source, *YEAR, "--output", target)
        self.assertIn("Porto trip", target.read_text())
        self.assertEqual(self.files(), ["in put/events.csv", "some where/year.html"])
        self.assertEqual(source.read_text(), EVENTS)

    def test_events_on_standard_input_need_no_file(self):
        self.run_cli("--events", "-", *YEAR, "--output", "year.html", stdin=EVENTS)
        html = (self.cwd / "year.html").read_text()
        self.assertIn("Porto trip", html)
        self.assertIn("Trade fair", html)
        self.assertEqual(self.files(), ["cwd/year.html"])

    def test_default_html_name(self):
        self.run_cli("--format", "html", "--events", "-", stdin=EVENTS)
        [name] = self.files()
        self.assertRegex(name, r"^cwd/years-planner-\d{8}\.html$")
        self.assertIn("Porto trip", (self.root / name).read_text())

    def test_html_does_not_need_reportlab(self):
        blocked = ("import runpy, sys; sys.modules['reportlab'] = None; "
                   "sys.argv = sys.argv[1:]; runpy.run_path(sys.argv[0], run_name='__main__')")
        self.run_cli("--events", "-", *YEAR, "--output", "year.html", stdin=EVENTS, python=("-c", blocked))
        self.assertEqual(self.files(), ["cwd/year.html"])

    @unittest.skipUnless(HAS_PDF, "reportlab is not installed")
    def test_default_output_name_is_unchanged(self):
        self.run_cli("--events", "-", stdin=EVENTS)
        [name] = self.files()
        self.assertRegex(name, r"^cwd/years-planner-\d{8}\.pdf$")
        self.assertEqual((self.root / name).read_bytes()[:5], b"%PDF-")

    @unittest.skipUnless(HAS_PDF, "reportlab is not installed")
    def test_every_pdf_look_renders(self):
        for flag, choices in {"--style": ("legible", "underline", "legacy"),
                              "--span-style": ("plateau", "season", "core", "taper",
                                               "rail", "capped", "spine", "outline"),
                              "--palette": ("standard", "light", "pastel"),
                              "--size": ("normal", "small")}.items():
            for choice in choices:
                with self.subTest(flag=flag, choice=choice):
                    target = self.root / f"{choice}.pdf"
                    self.run_cli("--events", SAMPLE, *YEAR, flag, choice, "--output", target)
                    self.assertEqual(target.read_bytes()[:5], b"%PDF-")

    def test_missing_input_or_folder_fails_without_output(self):
        self.run_cli("--events", self.root / "absent.csv", "--output", "x.html", code=1)
        self.run_cli("--events", "-", "--output", self.root / "absent/x.html", stdin=EVENTS, code=1)
        self.run_cli("--events", "-", "--output", "x.html", stdin="Trip,2027-04-10,,firm\n", code=1)
        self.assertEqual(self.files(), [])

    def test_no_events_draws_an_empty_planner(self):
        run = self.run_cli("--start", "2027-01-01", "--weeks", "10", "--output", "empty.html")
        self.assertIn("10 weeks", run.stdout)
        self.assertIn("0 events", run.stdout)

    def test_sample_matches(self):
        self.run_cli("--events", SAMPLE, *YEAR, "--output", "sample.html")
        self.assertEqual((self.cwd / "sample.html").read_text(),
                         (SKILL / "examples/sample_planner.html").read_text())

    def test_rows_and_seasonal_bars(self):
        sys.path.insert(0, str(SKILL / "scripts"))
        self.addCleanup(sys.path.remove, str(SKILL / "scripts"))
        from events import build_spans, parse_events_text, partition_spans
        rows = ("Fair,5/6,5/8,soft\nOpera\t5/9\tfirm\nWalk,5/10\n"
                "Whales,5/1/27,9/1/27,low\nWhales,6/1/27,7/1/27,high\n")
        grid, spans = partition_spans(parse_events_text(rows, reference_today=date(2027, 1, 1)))
        self.assertEqual([(e.name, e.start, e.end, e.type) for e in grid], [
            ("Fair", date(2027, 5, 6), date(2027, 5, 8), "soft"),
            ("Opera", date(2027, 5, 9), date(2027, 5, 9), "firm"),
            ("Walk", date(2027, 5, 10), date(2027, 5, 10), "others")])
        [bar] = build_spans(spans)
        self.assertEqual((bar.start, bar.end, bar.highs),
                         (date(2027, 5, 1), date(2027, 9, 1), [(date(2027, 6, 1), date(2027, 7, 1))]))


class CleanupTest(unittest.TestCase):
    """Exercise the documented snippet only inside disposable folders."""

    OLD = {"weeks-planner-2027-01-01.pdf", "weeks-planner-2027-02-07-events-alt.tsv",
           "years-planner-20270101.tsv", "years-planner-2027-01-01-alt.pdf"}
    KEEP = {"invoice-2027-01-01.pdf", "weeks-planner-2027-01-01-tax.pdf",
            "weeks-planner-2027-02-08.pdf", "weeks-planner-2027-02-30.pdf",
            "weeks-planner.pdf", "weeks-planner-2027-01-01.html",
            "years-planner-2025-0101.pdf", "weeks-planner-2027-01-02.pdf",
            "weeks-planner-2027-01-03.pdf"}

    def clean(self, folder_name, today):
        code = re.search(r"<<'PY'\n(.*?)\nPY\n", (SKILL / "SKILL.md").read_text(encoding="utf-8"), re.S)[1]
        code = code.replace("datetime.date.today()", f"datetime.date.fromisoformat('{today}')")
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / folder_name
            folder.mkdir(parents=True)
            for name in (self.OLD | self.KEEP) - {"weeks-planner-2027-01-02.pdf", "weeks-planner-2027-01-03.pdf"}:
                (folder / name).touch()
            (folder / "weeks-planner-2027-01-02.pdf").symlink_to("weeks-planner.pdf")
            (folder / "weeks-planner-2027-01-03.pdf").mkdir()
            subprocess.run([sys.executable, "-", str(folder)], input=code, check=True,
                           capture_output=True, text=True)
            return {p.name for p in folder.iterdir()}

    def test_only_on_sunday(self):
        self.assertEqual(self.clean("Calendar makers", "2027-03-01"), self.OLD | self.KEEP)

    def test_only_recognized_planner_files_even_in_lookalike_folders(self):
        # Feb 8 is exactly 20 days earlier. It must survive.
        for folder in ("Calendar makers", "other/Calendar makers", "Documents"):
            with self.subTest(folder=folder):
                self.assertEqual(self.clean(folder, "2027-02-28"), self.KEEP)


if __name__ == "__main__":
    unittest.main()
