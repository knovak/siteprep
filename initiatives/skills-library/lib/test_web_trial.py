"""Offline checks for the P4 packaging and download verifier."""

from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

sys.dont_write_bytecode = True
import pilot
from web_trial import HELPER, NAME

TRIAL = Path(__file__).with_name("web_trial.py").resolve()


class WebTrial(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.root = Path(scratch.name)
        files = pilot.candidate()
        self.digest = sha256(pilot.build(files)).hexdigest()
        self.archive = self.root / "candidate.zip"
        self.archive.write_bytes(pilot.build(files))
        self.attempt = self.root / "trial"
        self.source = self.attempt / "export-sample.json"
        self.output = self.root / "download.json"
        self.run_trial("prepare", self.attempt)

    def run_trial(self, *args, success=True):
        result = subprocess.run([sys.executable, TRIAL, "--archive", self.archive,
                                 "--sha256", self.digest, *args], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0 if success else 1, result.stderr)
        self.assertNotIn("Traceback", result.stderr)

    def test_reject_unverified_candidate(self):
        destination = self.root / "second"
        with ZipFile(self.archive) as archive:
            self.output.write_bytes(archive.read(f"{NAME}/examples/tagged.json"))
        self.digest = "0" * 64
        self.run_trial("prepare", destination, success=False)
        self.assertFalse(destination.exists())
        self.run_trial("check", self.source, self.output, success=False)

    def test_only_identifiers_change(self):
        self.run_trial("prepare", self.attempt, success=False)
        upload, = self.attempt.glob("*.zip")
        alias = upload.stem
        self.assertRegex(alias, r"^tag-bookmarks-test-[0-9a-f]{8}$")
        with ZipFile(self.archive) as original, ZipFile(upload) as trial:
            def relative(names):
                return [path.split("/", 1)[1] for path in names]

            self.assertEqual(relative(original.namelist()), relative(trial.namelist()))
            for path in relative(original.namelist()):
                old = original.read(f"{NAME}/{path}")
                new = trial.read(f"{alias}/{path}")
                if path in ("SKILL.md", "README.md", "agents/openai.yaml"):
                    self.assertIn(alias.encode(), new)
                    if path == "SKILL.md":
                        self.assertIn(f"name: {alias}\n".encode(), new)
                    if path == "agents/openai.yaml":
                        self.assertIn(f"${alias} ".encode(), new)
                    new = new.replace(f"# {alias}\n".encode(), b"# Tag bookmarks\n")
                    new = new.replace(f'display_name: "{alias}"'.encode(),
                                      b'display_name: "Tag bookmarks"')
                    new = new.replace(alias.encode(), NAME.encode())
                self.assertEqual(new, old, path)

    def test_reject_stale_or_modified_download(self):
        with ZipFile(self.archive) as archive:
            sample = archive.read(f"{NAME}/examples/tagged.json")
        self.output.write_bytes(sample)
        self.run_trial("check", self.source, self.output)
        self.run_trial("check", self.attempt / "reordered.json", self.output, success=False)
        for field, value in (("title", "Wrong title"), ("note", "Private"),
                             ("tags", ["tag_run:2026-09-07T20:55:59", "california"])):
            with self.subTest(field=field):
                doc = json.loads(sample)
                doc["items"][0][field] = value
                self.output.write_text(json.dumps(doc))
                self.run_trial("check", self.source, self.output, success=False)

    def test_custom_vocabulary(self):
        pilot.extract(pilot.candidate(), self.archive.read_bytes(), self.digest, self.root / "copy")
        choices = self.root / "choices.json"
        choices.write_text('[{"ref":"b0001","tags":["water_policy"]}]')
        subprocess.run(["node", self.root / "copy" / NAME / HELPER, "apply", self.source, choices,
                        "--vocabulary", self.attempt / "custom.txt", "--quiet", "-o", self.output],
                       check=True)
        self.run_trial("check", self.source, self.output, "--custom")
        self.run_trial("check", self.source, self.output, success=False)

    def test_observed_claude_filename(self):
        pilot.extract(pilot.candidate(), self.archive.read_bytes(), self.digest, self.root / "copy")
        vocab = self.attempt / "1234abcd-custom.txt"
        vocab.write_bytes((self.attempt / "custom.txt").read_bytes())
        choices = self.root / "choices.json"
        choices.write_text('[{"ref":"b0001","tags":["water_policy"]}]')
        subprocess.run(["node", self.root / "copy" / NAME / HELPER, "apply", self.source, choices,
                        "--vocabulary", vocab, "--quiet", "-o", self.output], check=True)
        check = ("check", self.source, self.output)
        self.run_trial(*check, "--custom", "--staged-name", vocab.name)
        self.run_trial(*check, "--custom", success=False)
        self.run_trial(*check, "--staged-name", vocab.name, success=False)
        for wrong in ("abcdef12-custom.txt", "../1234abcd-custom.txt", str(vocab), "other.txt"):
            with self.subTest(name=wrong):
                self.run_trial(*check, "--custom", "--staged-name", wrong, success=False)
        result = json.loads(self.output.read_bytes())
        result["items"][0]["note"] = "unexpected"
        self.output.write_text(json.dumps(result))
        self.run_trial(*check, "--custom", "--staged-name", vocab.name, success=False)


if __name__ == "__main__":
    unittest.main()
