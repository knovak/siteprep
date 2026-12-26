"""Offline R1 pilot mutations and R2 source, mirror and catalog fixtures."""

from copy import deepcopy
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import warnings
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

sys.dont_write_bytecode = True
import pilot


def damaged_archives(files):
    """Change one property at a time. Keep the reviewed manifest independent."""
    readme = "tag-bookmarks/README.md"
    skill = "tag-bookmarks/SKILL.md"
    for case, extra in [
        ("traversal", "tag-bookmarks/../outside.txt"),
        ("absolute", "/outside.txt"),
        ("duplicate", readme),
        ("case collision", readme.lower()),
        ("hook", "tag-bookmarks/hooks/hooks.json"),
        ("unreviewed", "tag-bookmarks/extra.txt"),
        ("missing rights", None),
        ("symlink", None),
        ("wrong version", None),
        ("broken link", None),
    ]:
        buf = BytesIO()
        with ZipFile(buf, "w") as archive:
            for path, data in files.items():
                if case == "missing rights" and path == "tag-bookmarks/LICENSE":
                    continue
                entry = ZipInfo(path, date_time=(2026, 12, 19, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                if case == "symlink" and path == readme:
                    entry.external_attr = 0o120777 << 16
                if case == "wrong version" and path == skill:
                    data = data.replace(b'0.1.0', b'0.1.x')
                if case == "broken link" and path == readme:
                    data = data.replace(b'examples/tagged.json', b'examples/absent.json')
                archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
            if extra:
                with warnings.catch_warnings():
                    warnings.filterwarnings("ignore", "Duplicate name:", UserWarning)
                    archive.writestr(ZipInfo(extra), b"{}")
        yield case, buf.getvalue()


class PilotArchives(unittest.TestCase):
    def test_rebuild_twice(self):
        files = pilot.candidate()
        first = pilot.build(files)
        expected = sha256(first).hexdigest()
        second = pilot.build(pilot.candidate())
        self.assertEqual(first, second)
        with tempfile.TemporaryDirectory() as temp:
            pilot.extract(files, second, expected, Path(temp) / "copy")

    def test_reject_changes_before_extraction(self):
        files = pilot.candidate()
        with tempfile.TemporaryDirectory() as temp, \
                patch.object(ZipFile, "extractall", side_effect=RuntimeError("extracted")):
            destination = Path(temp) / "unused"
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                pilot.extract(files, pilot.build(files), "0" * 64, destination)
            for case, data in damaged_archives(files):
                # Even an otherwise matching digest cannot admit unreviewed entries.
                with self.subTest(case=case), self.assertRaises(ValueError):
                    pilot.extract(files, data, sha256(data).hexdigest(), destination)
            self.assertFalse(destination.exists())


A, B, C = "show-alpha", "show-bravo", "show-charlie"
OLD, NEW = "1.0.0", "1.1.0"


def git(repo, *args):
    # These repositories have no remotes, inherited Git paths, hooks or credentials.
    env = dict(PATH=os.environ["PATH"], HOME=str(repo), GIT_CONFIG_NOSYSTEM="1",
               GIT_AUTHOR_NAME="Fixture", GIT_AUTHOR_EMAIL="fixture@example.invalid",
               GIT_COMMITTER_NAME="Fixture", GIT_COMMITTER_EMAIL="fixture@example.invalid",
               GIT_AUTHOR_DATE="2026-12-19T12:00:00Z", GIT_COMMITTER_DATE="2026-12-19T12:00:00Z")
    return subprocess.check_output(["git", *args], cwd=repo, env=env, stderr=subprocess.PIPE)


def write_version(repo, folder, name, version):
    target = repo / folder / name
    target.mkdir(parents=True, exist_ok=True)
    files = {
        "SKILL.md": f'---\nname: {name}\ndescription: Show a sample.\nmetadata:\n  version: "{version}"\n---\n',
        "README.md": f"# {name} {version}\n\n[Result](examples/result.html)\n",
        # If a preview renders this markup, it changes only its own page.
        "examples/result.html": (
            f'<b data-example="{name}">{name} &amp; {version}</b>\n'
            '<script>document.documentElement.dataset.sampleRan = "yes"</script>\n'
        ),
        "LICENSE": f"Synthetic {name} {version} fixture for local tests only.\n",
        "CHANGELOG.md": f"# {name} {version} · 2026-12-19\n",
    }
    for path, text in files.items():
        (target / path).parent.mkdir(parents=True, exist_ok=True)
        (target / path).write_text(text)
    git(repo, "add", "--", folder)
    git(repo, "commit", "-qm", f"{name} {version}")
    return git(repo, "rev-parse", "HEAD").decode().strip()


def tree(repo, commit, folder, name):
    path = f"{commit}:{folder}/{name}"
    names = git(repo, "ls-tree", "-r", "--name-only", path).decode().splitlines()
    return {key: git(repo, "show", f"{path}/{key}") for key in names}


def recovery_fixtures(root):
    """Create independent Git histories and versioned downloads in an empty scratch folder."""
    source, mirror, downloads = (root / key for key in ("source", "mirror", "downloads"))
    for repo in (source, mirror):
        repo.mkdir()
        git(repo, "init", "-q", "-b", "main", "--template=")
    downloads.mkdir()
    write_version(source, ".claude/skills", C, OLD)
    catalog = {}
    for name, version in [(A, OLD), (B, OLD), (A, NEW), (B, NEW)]:
        original = write_version(source, ".claude/skills", name, version)
        copy = write_version(mirror, "skills", name, version)
        filename = f"{name}-{version}.zip"
        with ZipFile(downloads / filename, "x") as archive:
            for key, content in tree(source, original, ".claude/skills", name).items():
                archive.writestr(ZipInfo(f"{name}/{key}"), content)
        data = (downloads / filename).read_bytes()
        entry = catalog.setdefault(name, {"history": {}})
        entry["history"][version] = {
            "siteprep": original, "mirror": copy, "url": f"https://example.invalid/{filename}",
            "bytes": len(data), "sha256": sha256(data).hexdigest(),
        }
        entry["current"] = version
        if len(catalog) == 2:
            label = "initial" if version == OLD else f"advance-{name}"
            (root / f"{label}.json").write_text(json.dumps(catalog, indent=2))
    write_version(mirror, "skills", A, OLD)
    catalog[A]["current"] = OLD
    (root / "rollback.json").write_text(json.dumps(catalog, indent=2))
    (source / ".claude/skills" / A / "README.md").write_text("Unreleased edit\n")


def invalid_selections(catalog):
    """Vary one reference in a copy while keeping the other skill intact."""
    broken = deepcopy(catalog)
    broken[A]["current"] = "9.9.9"
    yield "broken-pointer", broken
    missing = deepcopy(catalog)
    missing[A]["history"][OLD]["siteprep"] = "0" * 40
    yield "missing-commit", missing
    wrong = deepcopy(catalog)
    wrong[A]["history"][OLD]["siteprep"] = catalog[A]["history"][NEW]["siteprep"]
    yield "wrong-version", wrong


class RecoveryFixtures(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.root = Path(temp.name)
        recovery_fixtures(cls.root)
        cls.source = cls.root / "source"
        cls.mirror = cls.root / "mirror"

    def read(self, label):
        return json.loads((self.root / f"{label}.json").read_text())

    def test_selections_and_history(self):
        previous = {}
        for label, a, b in [("initial", OLD, OLD), (f"advance-{A}", NEW, OLD),
                            (f"advance-{B}", NEW, NEW), ("rollback", OLD, NEW)]:
            catalog = self.read(label)
            self.assertEqual({k: v["current"] for k, v in catalog.items()}, {A: a, B: b})
            for name, entry in catalog.items():
                old = previous.get(name, {}).get("history", {})
                for version, record in old.items():
                    self.assertEqual(entry["history"][version], record)
                pin = entry["history"][entry["current"]]
                files = tree(self.source, pin["siteprep"], ".claude/skills", name)
                self.assertIn(f"{name} {entry['current']}".encode(), files["README.md"])
            previous = catalog
        self.assertTrue((self.source / ".claude/skills" / C).exists())
        self.assertFalse((self.mirror / "skills" / C).exists())
        self.assertEqual((self.source / ".claude/skills" / A / "README.md").read_text(), "Unreleased edit\n")

    def test_invalid_selections(self):
        catalog = self.read("rollback")
        for case, broken in invalid_selections(catalog):
            with self.subTest(case=case):
                self.assertEqual(broken[B], catalog[B])
                entry = broken[A]
                if case == "broken-pointer":
                    self.assertNotIn(entry["current"], entry["history"])
                    continue
                commit = entry["history"][entry["current"]]["siteprep"]
                if case == "missing-commit":
                    with self.assertRaises(subprocess.CalledProcessError):
                        git(self.source, "cat-file", "-e", f"{commit}^{{commit}}")
                else:
                    files = tree(self.source, commit, ".claude/skills", A)
                    self.assertEqual(entry["current"], OLD)
                    self.assertIn(f'version: "{NEW}"'.encode(), files["SKILL.md"])
        self.assertEqual(catalog, self.read("rollback"))

    def test_pins_downloads_and_rollback_commit(self):
        catalog = self.read("rollback")
        self.assertEqual(len(list((self.root / "downloads").iterdir())), 4)
        for name, entry in catalog.items():
            self.assertEqual(set(entry["history"]), {OLD, NEW})
            for version, record in entry["history"].items():
                expected = tree(self.source, record["siteprep"], ".claude/skills", name)
                self.assertIn(f'version: "{version}"'.encode(), expected["SKILL.md"])
                self.assertEqual(tree(self.mirror, record["mirror"], "skills", name), expected)
                path = self.root / "downloads" / record["url"].split("/")[-1]
                data = path.read_bytes()
                self.assertEqual(len(data), record["bytes"])
                self.assertEqual(sha256(data).hexdigest(), record["sha256"])
                with ZipFile(BytesIO(data)) as archive:
                    self.assertEqual(archive.namelist(), [f"{name}/{key}" for key in expected])
                    for key, content in expected.items():
                        self.assertEqual(archive.read(f"{name}/{key}"), content)
                if version == entry["current"]:
                    self.assertEqual(tree(self.mirror, "HEAD", "skills", name), expected)
        self.assertEqual(git(self.mirror, "rev-parse", "HEAD^").decode().strip(),
                         catalog[B]["history"][NEW]["mirror"])


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization to enable pilot checks.")
    unittest.main()
