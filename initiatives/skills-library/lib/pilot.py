"""Build (--build) or check the one unreleased bookmark pilot. Requires full Git history."""

import argparse
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parents[1]
WORK = HERE / "work"
BASE = "0399cc57a16b17ccfabeca99119a9eb6d76040b3"
VERSION = "0.1.0"
ARCHIVE = WORK / f"tag-bookmarks-{VERSION}.zip"
STAMP = "2026-09-07T20:55:59"
FIXTURE = "test/fixtures/export-sample.json"
TESTS = "test/tag-bookmarks.test.mjs"
HELPER = "scripts/tag-bookmarks.mjs"


def candidate():
    # Only the reviewed files go into the ZIP. Keep a single executable source.
    def pinned(path):
        return subprocess.check_output(["git", "show", f"{BASE}:{path}"], cwd=HERE)

    files = {"LICENSE": pinned("LICENSE")}
    for path in (HELPER, FIXTURE, TESTS, "agents/openai.yaml", "vocabularies/default.json"):
        files[path] = pinned(".claude/skills/tag-bookmarks/" + path)
    for path in ("README.md", "SKILL.md.in", "CHANGELOG.md", "examples/prompt.md",
                 "examples/assignments.json", "examples/tagged.json"):
        source = WORK / "source" / path
        if source.is_symlink() or not source.is_file():
            raise ValueError(f"Expected a regular file at {source}")
        files[path.removesuffix(".in")] = source.read_bytes()
    return {"tag-bookmarks/" + path: data for path, data in sorted(files.items())}


def build(files):
    with ZipFile(ARCHIVE, "w") as archive:
        for name, data in files.items():
            entry = ZipInfo(name, date_time=(2026, 12, 19, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED)


def snapshot(root):
    return {p.relative_to(root).as_posix(): p.read_bytes()
            for p in root.rglob("*") if p.is_file()}


def extract(files, destination):
    with ZipFile(ARCHIVE) as archive:
        assert archive.namelist() == list(files), "Unexpected or missing ZIP entries"
        for entry in archive.infolist():
            data = files[entry.filename]
            assert entry.external_attr >> 16 == 0o100644, entry.filename
            assert entry.file_size == len(data) and archive.read(entry) == data, entry.filename
        archive.extractall(destination)
    assert snapshot(destination) == files
    skill = destination / "tag-bookmarks"
    header = (skill / "SKILL.md").read_text().split("---\n")[1]
    assert header.splitlines()[0] == "name: tag-bookmarks"
    assert f'metadata:\n  version: "{VERSION}"' in header
    links = set(re.findall(r"\]\(([^)]+)\)", (skill / "README.md").read_text()))
    assert {FIXTURE, "examples/prompt.md", "examples/tagged.json", "examples/assignments.json"} <= links
    assert all(f"tag-bookmarks/{path}" in files for path in links)
    print(f"P1: {len(files)} files, {ARCHIVE.stat().st_size} bytes compressed, "
          f"{sum(map(len, files.values()))} unpacked, {len(links)} local links")
    print(f"SHA-256: {hashlib.sha256(ARCHIVE.read_bytes()).hexdigest()}")
    return skill


def checked_output(path):
    doc = json.loads(path.read_bytes())
    created = doc.pop("exported_at")
    assert created == doc["tagged_by"].pop("at")
    datetime.strptime(created, "%Y-%m-%dT%H:%M:%S.%fZ")
    return doc


def replay(skill, cwd, custom=False):
    cwd.mkdir()
    env = {"PATH": os.environ["PATH"], "TMPDIR": str(cwd), "HOME": str(cwd)}

    def node(*args, status=0):
        run = subprocess.run(["node", *args], cwd=cwd, env=env, capture_output=True, text=True)
        assert run.returncode == status, run.stderr or run.stdout
        return run

    source = skill / FIXTURE
    original = source.read_bytes()
    bookmarks = json.loads(original)["items"]
    assert len(bookmarks) == 6
    choices = skill / "examples/assignments.json"
    assignments = json.loads(choices.read_bytes())
    tag = "tag_run:" + STAMP
    flags = []
    if custom:
        (cwd / "custom.txt").write_text("dimension: topic\nwater_policy\n")
        flags = ["--vocabulary", "custom.txt"]
    else:
        tests = node("--test", "--test-reporter=tap", skill / TESTS)
        assert "# pass 26" in tests.stdout and "# fail 0" in tests.stdout, tests.stdout

    script = skill / HELPER
    sheet = json.loads(node(script, "prepare", source, *flags).stdout)
    assert len(sheet["items"]) == 6
    assert sheet["source"]["fingerprint"] == assignments["source_fingerprint"] == "16f1e8b342c24050"
    assert assignments["items"] == [{"ref": "b0001", "tags": ["california"]}]
    expected = checked_output(skill / "examples/tagged.json")
    if custom:
        assert sheet["vocabulary"]["dimensions"][0]["tags"] == ["water_policy"]
        assignments["items"][0]["tags"] = ["water_policy"]
        choices = cwd / "custom.json"
        choices.write_text(json.dumps(assignments))
        expected["tagged_by"].update(vocabulary="custom", dimensions=["topic"])
        expected["items"][0]["tags"] = [tag, "water_policy"]
    first = [tag, "water_policy"] if custom else ["california", tag, "usa"]
    assert expected["items"] == [
        {"url": row["url"], "title": row["title"], "tags": [tag] if i else first}
        for i, row in enumerate(bookmarks)
    ]
    for out in ("one.json", "two.json"):
        node(script, "apply", source, choices, *flags, "--run-tag", STAMP, "-o", out)
        assert checked_output(cwd / out) == expected
        assert source.read_bytes() == original
    if custom:
        print("P3: water_policy replaced california and usa, all six items kept the run tag")
        return

    assignments["items"][0]["tags"] = ["unknown_tag"]
    (cwd / "invalid.json").write_text(json.dumps(assignments))
    reversed_export = json.loads(original)
    reversed_export["items"].reverse()
    reversed_path = cwd / "reversed.json"
    reversed_path.write_text(json.dumps(reversed_export))
    for export, picks, output, message in (
        (source, "invalid.json", "unknown.json", '"unknown_tag" is not in the vocabulary'),
        (reversed_path, choices, "stale.json", "does not match a3ae1427e96ed36b"),
    ):
        before = export.read_bytes()
        result = node(script, "apply", export, picks, "-o", output, status=2)
        assert message in result.stderr and not (cwd / output).exists(), result.stderr
        assert export.read_bytes() == before
    print("P2: 26 tests passed, two exact replays apart from creation times, both failures rejected")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization to enable checks.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true", help="replace the pilot ZIP before checking")
    files = candidate()
    if parser.parse_args().build:
        build(files)
    with tempfile.TemporaryDirectory(prefix="bookmark pilot ") as tmp:
        root = Path(tmp)
        folder = root / "empty"
        folder.mkdir()
        skill = extract(files, folder)
        replay(skill, root / "original")
        replay(skill, root / "custom", custom=True)
        replay(skill, root / "restored")
        assert snapshot(folder) == files
        print("The extracted package is unchanged.")
