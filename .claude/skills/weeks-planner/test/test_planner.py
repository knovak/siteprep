"""Checks for inputs, outputs and layout. Uses only made-up events and temporary folders.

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
SAMPLE = SKILL / "examples/sample_events.tsv"
EVENTS = "Porto trip\t2027-04-10\t2027-04-14\tblue green\nOpera\t2027-04-17\n"
HAS_PDF = find_spec("reportlab") is not None


class PlannerTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="weeks planner ")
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
        source = self.root / "in put/events.tsv"
        target = self.root / "some where/trips.html"
        source.parent.mkdir()
        target.parent.mkdir()
        source.write_text(EVENTS)
        self.run_cli("--events", source, "--output", target)
        self.assertIn("Porto trip", target.read_text())
        self.assertEqual(self.files(), ["in put/events.tsv", "some where/trips.html"])
        self.assertEqual(source.read_text(), EVENTS)

    def test_events_on_standard_input_need_no_file(self):
        self.run_cli("--events", "-", "--output", "trips.html", stdin=EVENTS)
        html = (self.cwd / "trips.html").read_text()
        self.assertIn("Porto trip", html)
        self.assertIn("Opera", html)
        self.assertEqual(self.files(), ["cwd/trips.html"])

    def test_html_does_not_need_reportlab(self):
        blocked = ("import runpy, sys; sys.modules['reportlab'] = None; "
                   "sys.argv = sys.argv[1:]; runpy.run_path(sys.argv[0], run_name='__main__')")
        self.run_cli("--events", "-", "--output", "trips.html", stdin=EVENTS, python=("-c", blocked))
        self.assertEqual(self.files(), ["cwd/trips.html"])

    @unittest.skipUnless(HAS_PDF, "reportlab is not installed")
    def test_default_output_name_is_unchanged(self):
        self.run_cli("--events", "-", stdin=EVENTS)
        [name] = self.files()
        self.assertRegex(name, r"^cwd/weeks-planner-\d{8}\.pdf$")
        self.assertEqual((self.root / name).read_bytes()[:5], b"%PDF-")

    @unittest.skipUnless(HAS_PDF, "reportlab is not installed")
    def test_every_pdf_look_renders(self):
        for flag, choices in {"--style": ("fit", "quiet", "legacy"),
                              "--caps": ("pill", "none", "chevron", "cap", "hairline"),
                              "--packing": ("tight", "loose")}.items():
            for choice in choices:
                with self.subTest(flag=flag, choice=choice):
                    target = self.root / f"{choice}.pdf"
                    self.run_cli("--events", SAMPLE, flag, choice, "--output", target)
                    self.assertEqual(target.read_bytes()[:5], b"%PDF-")

    def test_missing_input_or_folder_fails_without_output(self):
        self.run_cli("--events", self.root / "absent.tsv", "--output", "x.html", code=1)
        self.run_cli("--events", "-", "--output", self.root / "absent/x.html", stdin=EVENTS, code=1)
        self.run_cli("--events", "-", "--output", "x.html", stdin="No date here\n", code=1)
        self.assertEqual(self.files(), [])

    def test_from_date_drops_finished_events(self):
        run = self.run_cli("--events", "-", "--from-date", "2027-04-15", "--output", "x.html", stdin=EVENTS)
        self.assertIn("1 events", run.stdout)
        self.assertNotIn("Porto trip", (self.cwd / "x.html").read_text())

    def test_sample_matches(self):
        self.run_cli("--events", SAMPLE, "--output", "sample.html")
        self.assertEqual((self.cwd / "sample.html").read_text(),
                         (SKILL / "examples/sample_planner.html").read_text())

    def test_row_formats(self):
        sys.path.insert(0, str(SKILL / "scripts"))
        self.addCleanup(sys.path.remove, str(SKILL / "scripts"))
        from events import parse_events_text
        today = date(2027, 1, 1)
        for row in ("Fair\t2027-05-06\t2027-05-08\tred", "Fair, 5/6/27, 5/8/27, red",
                    "Fair 5/6 5/8 red", "Fair 5/6-5/8 red", "Fair\t5/6-5/8\tred"):
            with self.subTest(row=row):
                [event] = parse_events_text(row, reference_today=today)
                self.assertEqual((event.name, event.start, event.end, event.tag),
                                 ("Fair", date(2027, 5, 6), date(2027, 5, 8), "red"))


class CleanupTest(unittest.TestCase):
    """Run the cleanup code exactly as SKILL.md gives it, on a chosen weekday."""

    FILES = ["weeks-planner-2027-01-01.pdf", "years-planner-20270101.tsv", "tax-2027-01-01.pdf",
             "weeks-planner-2027-02-08.pdf", "weeks-planner-2027-02-07.pdf", "weeks-planner.pdf",
             "weeks-planner-2027-01-01.html"]

    def clean(self, folder_name, today):
        code = re.search(r"<<'PY'\n(.*?)\nPY\n", (SKILL / "SKILL.md").read_text(encoding="utf-8"), re.S)[1]
        code = code.replace("datetime.date.today()", f"datetime.date.fromisoformat('{today}')")
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / folder_name
            folder.mkdir()
            for name in self.FILES:
                (folder / name).touch()
            subprocess.run([sys.executable, "-", str(folder)], input=code, capture_output=True, text=True)
            return sorted(set(self.FILES) - {p.name for p in folder.iterdir()})

    def test_only_on_sunday(self):
        self.assertEqual(self.clean("Calendar makers", "2027-03-01"), [])

    def test_default_folder_keeps_its_rule(self):
        # 2027-02-28 is a Sunday. 20 days earlier is February 8, which is kept.
        self.assertEqual(self.clean("Calendar makers", "2027-02-28"),
                         ["tax-2027-01-01.pdf", "weeks-planner-2027-01-01.pdf",
                          "weeks-planner-2027-02-07.pdf", "years-planner-20270101.tsv"])

    def test_other_folders_lose_only_planner_files(self):
        self.assertEqual(self.clean("Documents", "2027-02-28"),
                         ["weeks-planner-2027-01-01.pdf", "weeks-planner-2027-02-07.pdf",
                          "years-planner-20270101.tsv"])


if __name__ == "__main__":
    unittest.main()
