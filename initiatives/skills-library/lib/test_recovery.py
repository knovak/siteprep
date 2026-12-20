"""R2 rehearsal using only temporary Git histories and local fixture files."""

from hashlib import sha256
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from zipfile import ZipFile

sys.dont_write_bytecode = True
from test_release_fixtures import A, B, C, OLD, NEW, git, recovery_fixtures, tree, write_version


class Interrupted(Exception):
    """A simulated stop between two durable operations."""


def check_zip(path, pin):
    data = path.read_bytes()
    if len(data) != pin["bytes"] or sha256(data).hexdigest() != pin["sha256"]:
        raise ValueError("conflicting ZIP")


def attempt(root, name, stop=None):
    """Retry a synthetic update using only the fixtures and state left on disk."""
    state = root / "attempt"
    mirror = state / "mirror"
    catalog = state / "catalog.json"
    current = json.loads(catalog.read_bytes())
    history = current[name]["history"]
    pin = json.loads((root / f"advance-{name}.json").read_bytes())[name]["history"][NEW]
    tag = state / f"skill-{name}-v{NEW}"
    download = state / f"{name}-{NEW}.zip"
    candidate = root / "downloads" / download.name

    def checkpoint(step):
        if step == stop:
            raise Interrupted(step)

    # Check existing files before changing the mirror. A stale attempt must
    # never replace a tag, download, history record or later rollback.
    check_zip(candidate, pin)
    if tag.exists() and tag.read_text() != pin["mirror"]:
        raise ValueError("conflicting tag")
    if download.exists():
        check_zip(download, pin)
    if NEW in history:
        if history[NEW] != pin or not tag.exists() or not download.exists():
            raise ValueError("incomplete or conflicting history")
        return

    checkpoint("before mirror")
    head = git(mirror, "rev-parse", "HEAD").decode().strip()
    if head != pin["mirror"]:
        parent = git(root / "mirror", "rev-parse", pin["mirror"] + "^").decode().strip()
        if head != parent:
            raise ValueError("unexpected mirror revision")
        head = write_version(mirror, "skills", name, NEW)
    checkpoint("after commit")
    source = tree(root / "source", pin["siteprep"], ".claude/skills", name)
    if head != pin["mirror"] or tree(mirror, head, "skills", name) != source:
        raise ValueError("mirror differs from source")
    if not tag.exists():
        with tag.open("x") as out:
            out.write(head)
    checkpoint("after tag")
    if not download.exists():
        with download.open("xb") as out:
            out.write(candidate.read_bytes())
    checkpoint("after download")

    check_zip(download, pin)
    if tag.read_text() != head:
        raise ValueError("conflicting tag")
    history[NEW] = pin
    current[name]["current"] = NEW
    draft = state / "next.json"
    draft.write_text(json.dumps(current, indent=2))
    draft.replace(catalog)


class Recovery(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        recovery_fixtures(self.root)
        self.state = self.root / "attempt"
        self.repo = self.state / "mirror"
        self.repo.mkdir(parents=True)
        git(self.repo, "init", "-q", "-b", "main", "--template=")
        self.catalog = self.state / "catalog.json"
        self.catalog.write_bytes((self.root / "initial.json").read_bytes())
        for name in (A, B):
            commit = write_version(self.repo, "skills", name, OLD)
            pin = self.read()[name]["history"][OLD]
            self.assertEqual(commit, pin["mirror"])
            (self.state / f"skill-{name}-v{OLD}").write_text(commit)
            path = self.state / f"{name}-{OLD}.zip"
            path.write_bytes((self.root / "downloads" / path.name).read_bytes())

    def read(self):
        return json.loads(self.catalog.read_bytes())

    def snapshot(self):
        return (git(self.repo, "rev-parse", "HEAD"),
                {path.name: (path.read_bytes(), path.stat().st_mtime_ns)
                 for path in self.state.iterdir() if path.is_file()})

    def test_working_edit_and_out_of_order_update(self):
        before = self.snapshot()
        source = self.root / "source"
        (source / ".claude/skills" / A / "README.md").write_text("Another development edit\n")
        pin = self.read()[A]["history"][OLD]
        expected = tree(source, pin["siteprep"], ".claude/skills", A)["README.md"]
        self.assertIn(f"{A} {OLD}".encode(), expected)
        with ZipFile(self.state / f"{A}-{OLD}.zip") as archive:
            self.assertEqual(archive.read(f"{A}/README.md"), expected)
        # The staged B commit assumes that A advanced already.
        with self.assertRaisesRegex(ValueError, "unexpected mirror revision"):
            attempt(self.root, B)
        self.assertEqual(self.snapshot(), before)

    def test_resume_at_each_boundary(self):
        for step, commits, tag, download in [
            ("before mirror", 2, False, False),
            ("after commit", 3, False, False),
            ("after tag", 3, True, False),
            ("after download", 3, True, True),
        ]:
            with self.subTest(step=step), self.assertRaisesRegex(Interrupted, step):
                attempt(self.root, A, step)
            self.assertEqual(self.catalog.read_bytes(), (self.root / "initial.json").read_bytes())
            self.assertEqual(int(git(self.repo, "rev-list", "--count", "HEAD")), commits)
            self.assertEqual((self.state / f"skill-{A}-v{NEW}").exists(), tag)
            self.assertEqual((self.state / f"{A}-{NEW}.zip").exists(), download)

        # A successful retry must reuse matching files, even if rewriting
        # them would produce identical bytes.
        for path in [self.state / f"skill-{A}-v{NEW}", self.state / f"{A}-{NEW}.zip"]:
            os.utime(path, (1000000000, 1000000000))
        before = self.snapshot()
        attempt(self.root, A)
        self.assertEqual(self.catalog.read_bytes(), (self.root / f"advance-{A}.json").read_bytes())
        after = self.snapshot()
        self.assertEqual(after[0], before[0])
        for path, original in before[1].items():
            if path != "catalog.json":
                self.assertEqual(after[1][path], original)
        attempt(self.root, A)
        self.assertEqual(self.snapshot(), after)

    def test_already_recorded_conflict(self):
        attempt(self.root, A)
        catalog = self.read()
        catalog[A]["history"][NEW]["sha256"] = "0" * 64
        self.catalog.write_text(json.dumps(catalog))
        before = self.snapshot()
        with self.assertRaisesRegex(ValueError, "conflicting history"):
            attempt(self.root, A)
        self.assertEqual(self.snapshot(), before)

    def test_conflicts_leave_state_unchanged(self):
        with self.assertRaises(Interrupted):
            attempt(self.root, A, "after download")
        archive = self.state / f"{A}-{NEW}.zip"
        tag = self.state / f"skill-{A}-v{NEW}"
        data = archive.read_bytes()
        for path, replacement, message in [
            (tag, self.read()[A]["history"][OLD]["mirror"].encode(), "conflicting tag"),
            (archive, data[:-1], "conflicting ZIP"),
            (archive, bytes([data[0] ^ 1]) + data[1:], "conflicting ZIP"),
        ]:
            with self.subTest(message=message, size=len(replacement)):
                original = path.read_bytes()
                path.write_bytes(replacement)
                before = self.snapshot()
                with self.assertRaisesRegex(ValueError, message):
                    attempt(self.root, A)
                self.assertEqual(self.snapshot(), before)
                path.write_bytes(original)

    def test_independent_update_then_rollback(self):
        with self.assertRaises(Interrupted):
            attempt(self.root, A, "after tag")
        attempt(self.root, A)
        attempt(self.root, B)
        self.assertEqual(self.catalog.read_bytes(), (self.root / f"advance-{B}.json").read_bytes())

        # Restore A in a new local commit and select its earlier record.
        # The old tag must continue to identify the original release.
        latest = write_version(self.repo, "skills", A, OLD)
        self.assertEqual(latest, git(self.root / "mirror", "rev-parse", "HEAD").decode().strip())
        catalog = self.read()
        catalog[A]["current"] = OLD
        self.catalog.write_text(json.dumps(catalog, indent=2))
        self.assertEqual(self.catalog.read_bytes(), (self.root / "rollback.json").read_bytes())
        before = self.snapshot()
        attempt(self.root, A)
        self.assertEqual(self.snapshot(), before)
        self.assertFalse((self.repo / "skills" / C).exists())
        for name, version in [(A, OLD), (B, NEW)]:
            for released, pin in catalog[name]["history"].items():
                self.assertEqual((self.state / f"skill-{name}-v{released}").read_text(), pin["mirror"])
                path = self.state / f"{name}-{released}.zip"
                check_zip(path, pin)
                expected = tree(self.root / "source", pin["siteprep"], ".claude/skills", name)
                with ZipFile(path) as archive:
                    self.assertEqual({key: archive.read(f"{name}/{key}") for key in expected}, expected)
                if released == version:
                    self.assertEqual(tree(self.repo, "HEAD", "skills", name), expected)


if __name__ == "__main__":
    unittest.main()
