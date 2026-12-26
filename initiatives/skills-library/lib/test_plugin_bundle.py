"""Offline checks for the calendar-makers plugin. Needs a commit with its files."""

from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
import plugin_bundle
from pilot import build


class PluginBundleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = plugin_bundle.candidate("calendar-makers")
        cls.bundle = json.loads((plugin_bundle.HERE / "work/calendar-makers/bundle.json").read_text())
        cls.members = {name: {path.split("/", 3)[3]: data for path, data in cls.files.items()
                              if path.startswith(f"calendar-makers/skills/{name}/")}
                       for name in cls.bundle["skills"]}

    def assemble(self, bundle=None, members=None):
        return plugin_bundle.assemble(bundle or self.bundle, self.files["calendar-makers/README.md"],
                                      self.files["calendar-makers/LICENSE"], members or self.members)

    def test_builds_match_and_members_pass_alone_and_together(self):
        first, second = build(self.files), build(self.files)
        self.assertEqual(first, second)
        with tempfile.TemporaryDirectory(prefix="plugin test ") as temp:
            scratch = Path(temp)
            root = plugin_bundle.extract(self.files, first, sha256(first).hexdigest(), scratch / "plugin")
            results = plugin_bundle.run_member_tests(root, scratch)
            self.assertEqual(len(results), 4, results)
            self.assertEqual(plugin_bundle.snapshot(scratch / "plugin"), self.files)

    def test_gemini_archives_match_the_committed_skills(self):
        review = plugin_bundle.HERE / "work/gemini-planners"
        with tempfile.TemporaryDirectory() as temp:
            scratch = Path(temp)
            output = scratch / "gemini"
            plugin_bundle.write_gemini(self.files, output)
            with self.assertRaises(FileExistsError):
                plugin_bundle.write_gemini(self.files, output)
            self.assertEqual({p.stem for p in output.glob("*.zip")}, set(self.members))
            for name, member in self.members.items():
                with self.subTest(skill=name):
                    generated = (output / f"{name}.zip").read_bytes()
                    self.assertEqual(generated, build(member))
                    # Compression can differ across systems. Compare every unpacked
                    # entry, path and permission in the actual review downloads.
                    data = (review / f"{name}.zip").read_bytes()
                    root = plugin_bundle.extract(member, data, sha256(data).hexdigest(), scratch / name)
                    self.assertTrue((root / "SKILL.md").is_file())
                    self.assertEqual(plugin_bundle.snapshot(root), member)

    def test_gemini_rejects_links_that_need_the_other_skill(self):
        files = dict(self.files)
        files["calendar-makers/skills/weeks-planner/README.md"] = b"[sibling](../years-planner/SKILL.md)"
        with self.assertRaisesRegex(ValueError, "broken link"):
            plugin_bundle.gemini_members(files)

    def test_manifest_matches_the_bundle(self):
        manifest = json.loads(self.files["calendar-makers/.claude-plugin/plugin.json"])
        self.assertEqual(manifest, {key: value for key, value in self.bundle.items() if key != "skills"})
        for name, skill in self.members.items():
            self.assertEqual(skill, plugin_bundle.committed("HEAD", f".claude/skills/{name}"))

    def test_rejects_bad_members(self):
        def change(path, data):
            members = deepcopy(self.members)
            members["weeks-planner"][path] = data
            return members
        skill = self.members["weeks-planner"]
        for case, members in {
            "version": change("SKILL.md", skill["SKILL.md"].replace(b'"0.4.0"', b'"0.4.1"')),
            "license": change("LICENSE", b"Other terms\n"),
            "home folder": change("notes.md", b"/Users/" + b"someone/trips"),
            "email": change("notes.md", b"someone" + b"@example.com"),
            "email in PDF metadata": change("notes.pdf", b"/Author (someone" + b"@example.com)\nstream\nx\nendstream"),
            "traversal": change("../outside.txt", b"x"),
            "hook": change("hooks/hooks.json", b"{}"),
            "case collision": change("readme.md", b"x"),
            "broken link": change("README.md", b"[Missing](absent.md)"),
            "missing skill": {"weeks-planner": skill},
        }.items():
            with self.subTest(case=case), self.assertRaises(ValueError):
                self.assemble(members=members)

    def test_rejects_a_changed_archive(self):
        data = build(self.files)
        changed = dict(self.files)
        changed["calendar-makers/README.md"] += b"\n"
        with tempfile.TemporaryDirectory() as temp:
            target = Path(temp) / "plugin"
            for archive, digest in ((data, "0" * 64), (build(changed), sha256(build(changed)).hexdigest())):
                with self.assertRaises(ValueError):
                    plugin_bundle.extract(self.files, archive, digest, target)
            self.assertFalse(target.exists())


if __name__ == "__main__":
    unittest.main()
