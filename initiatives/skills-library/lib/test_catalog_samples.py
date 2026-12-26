"""Prepare offline R1 catalog inputs and browser expectations without publishing a site."""

from hashlib import sha256
from html import escape
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest
from zipfile import ZipFile

sys.dont_write_bytecode = True
from test_release_fixtures import A, B, C, OLD, NEW, recovery_fixtures, tree
import pilot


def prepare(root):
    """Use a fresh scratch directory. Only the integration PR renders these inputs."""
    root.mkdir()
    recovery_fixtures(root)
    selected = json.loads((root / "rollback.json").read_bytes())
    selected[C] = {"current": None, "history": {}}
    (root / "empty.json").write_text("{}\n")
    (root / "selected.json").write_text(json.dumps(selected, indent=2))

    # Keep browser expectations independent of the renderer and its URL scheme.
    expected = {}
    for name, version in ((A, OLD), (B, NEW)):
        pin = selected[name]["history"][version]
        files = tree(root / "source", pin["siteprep"], ".claude/skills", name)
        sample = files["examples/result.html"].decode()
        expected[name] = {
            "heading": f"{name} {version}",
            "readmeLink": "Result",
            "sampleText": sample,
            "sampleMarkup": f"<pre>{escape(sample, quote=False)}</pre>",
            "historyText": files["CHANGELOG.md"].decode(),
            "licenseText": files["LICENSE"].decode(),
            "zipUrl": pin["url"],
            "sha256": pin["sha256"],
        }
    (root / "expected.json").write_text(json.dumps(expected, indent=2))


class Sample(HTMLParser):
    """Inspect a standalone preview fragment without running scripts."""
    def __init__(self, markup):
        super().__init__()
        self.tags = []
        self.text = ""
        self.feed(markup)
        self.close()

    def handle_starttag(self, tag, attrs):
        self.tags.append(tag)

    def handle_data(self, data):
        self.text += data


class CatalogSamples(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.root = Path(temp.name) / "fixtures"
        prepare(cls.root)
        cls.expected = json.loads((cls.root / "expected.json").read_bytes())

    def test_selection(self):
        self.assertEqual(json.loads((self.root / "empty.json").read_bytes()), {})
        catalog = json.loads((self.root / "selected.json").read_bytes())
        self.assertIsNone(catalog[C]["current"])
        self.assertEqual(set(self.expected), {A, B})
        for name, version in ((A, OLD), (B, NEW)):
            self.assertEqual(catalog[name]["current"], version)
            pin = catalog[name]["history"][version]
            row = self.expected[name]
            self.assertEqual(row["zipUrl"], f"https://example.invalid/{name}-{version}.zip")
            self.assertEqual(row["sha256"], pin["sha256"])
            download = self.root / "downloads" / f"{name}-{version}.zip"
            self.assertEqual(sha256(download.read_bytes()).hexdigest(), row["sha256"])
            with ZipFile(download) as archive:
                readme = archive.read(f"{name}/README.md").decode()
                self.assertIn("# " + row["heading"], readme)
                self.assertIn(f'[{row["readmeLink"]}](examples/result.html)', readme)
                for file, key in (("examples/result.html", "sampleText"),
                                  ("CHANGELOG.md", "historyText"), ("LICENSE", "licenseText")):
                    self.assertEqual(archive.read(f"{name}/{file}").decode(), row[key])

    def test_text_only_sample(self):
        for row in self.expected.values():
            raw = row["sampleText"]
            self.assertEqual(Sample(raw).tags, ["b", "script"])
            self.assertIn("&amp;", raw)
            preview = Sample(row["sampleMarkup"])
            self.assertEqual(preview.tags, ["pre"])
            self.assertEqual(preview.text, raw)
            double = escape(escape(raw, quote=False), quote=False)
            self.assertNotEqual(Sample(f"<pre>{double}</pre>").text, raw)

    def test_pilot_readme_destinations(self):
        with ZipFile(BytesIO(pilot.build(pilot.candidate()))) as archive:
            readme = archive.read("tag-bookmarks/README.md").decode()
            links = re.findall(r"\[([^\]]+)\]\(([^)]+)\)", readme)
            self.assertEqual(links[0], ("See the result", "examples/tagged.json"))
            self.assertEqual({path for _, path in links}, {
                "examples/tagged.json", pilot.FIXTURE, "examples/prompt.md",
                "examples/assignments.json", "SKILL.md", "vocabularies/default.json",
                "CHANGELOG.md", "LICENSE",
            })
            for _, path in links:
                self.assertTrue(archive.read("tag-bookmarks/" + path))


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--prepare":
        prepare(Path(sys.argv[2]))
    else:
        unittest.main()
