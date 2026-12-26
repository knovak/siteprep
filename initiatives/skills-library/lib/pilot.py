"""Build or check the unreleased bookmark ZIP from the committed skill at HEAD."""

import argparse
from datetime import datetime
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parents[1]
VERSION = "0.1.0"
STAMP = "2026-09-07T20:55:59"
FIXTURE = "test/fixtures/export-sample.json"
TESTS = "test/tag-bookmarks.test.mjs"
HELPER = "scripts/tag-bookmarks.mjs"


def candidate():
    """Read exactly the reviewed files from a single Git tree, ignoring working edits."""
    expected = {HELPER, FIXTURE, TESTS, "agents/openai.yaml", "vocabularies/default.json",
                "README.md", "SKILL.md", "CHANGELOG.md", "LICENSE", "examples/prompt.md",
                "examples/assignments.json", "examples/tagged.json"}

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=HERE)

    commit = git("rev-parse", "HEAD").decode().strip()
    entries = git("ls-tree", "--full-tree", "-rz", f"{commit}:.claude/skills/tag-bookmarks")
    files = {}
    for entry in entries.rstrip(b"\0").split(b"\0"):
        meta, path = entry.decode().split("\t", 1)
        mode, kind, oid = meta.split()
        if mode != "100644" or kind != "blob" or path not in expected:
            raise ValueError(f"Unexpected file or permissions: {path}")
        files[path] = git("cat-file", "blob", oid)
    if expected != set(files) or files["LICENSE"] != git("show", f"{commit}:LICENSE"):
        raise ValueError("Incomplete skill or changed license")
    frontmatter = files["SKILL.md"].decode().split("---\n", 2)
    if (len(frontmatter) != 3 or frontmatter[0] or not frontmatter[1].startswith("name: tag-bookmarks\n")
            or not frontmatter[1].endswith(f'metadata:\n  version: "{VERSION}"\n')):
        raise ValueError("Expected tag-bookmarks with the reviewed version")
    links = set(re.findall(r"\]\(([^)]+)\)", files["README.md"].decode()))
    required_links = {FIXTURE, "examples/prompt.md", "examples/tagged.json", "examples/assignments.json"}
    if not required_links <= links <= expected:
        raise ValueError("Missing or broken README links")
    return {"tag-bookmarks/" + path: data for path, data in sorted(files.items())}


def build(files):
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for name, data in sorted(files.items()):
            entry = ZipInfo(name, date_time=(2026, 12, 19, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
    return output.getvalue()


def snapshot(root):
    return {p.relative_to(root).as_posix(): p.read_bytes()
            for p in root.rglob("*") if p.is_file()}


def extract(files, data, expected_sha256, destination):
    """Verify the supplied bytes and every entry before creating a fresh directory."""
    if sha256(data).hexdigest() != expected_sha256:
        raise ValueError("ZIP SHA-256 differs from the independently recorded digest")
    with ZipFile(BytesIO(data)) as archive:
        if archive.namelist() != list(files):
            raise ValueError("Unexpected or missing ZIP entries")
        for entry in archive.infolist():
            source = files[entry.filename]
            if (entry.orig_filename != entry.filename or entry.external_attr >> 16 != 0o100644
                    or entry.file_size != len(source) or archive.read(entry) != source):
                raise ValueError(f"Entry differs from committed source: {entry.filename}")
        destination.mkdir()
        archive.extractall(destination)
    if snapshot(destination) != files:
        raise ValueError("Extracted files differ from committed source")
    return destination / "tag-bookmarks"


def test_copy(destination):
    """For offline unit tests only, verify a second build against the first."""
    files = candidate()
    digest = sha256(build(files)).hexdigest()
    return extract(files, build(files), digest, destination)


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
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--build", type=Path, help="write a new ZIP outside the checkout")
    mode.add_argument("--archive", type=Path, help="verify a previously built ZIP and run P1–P3")
    parser.add_argument("--sha256", help="digest recorded independently at build time")
    args = parser.parse_args()
    if (args.archive is None) != (args.sha256 is None):
        parser.error("--archive and --sha256 must be supplied together")
    files = candidate()
    if args.build:
        if HERE.parents[1] in args.build.resolve().parents:
            parser.error("Choose a new ZIP outside the checkout")
        data = build(files)
        with args.build.open("xb") as output:
            output.write(data)
        print(sha256(data).hexdigest())
        raise SystemExit(0)
    with tempfile.TemporaryDirectory(prefix="bookmark pilot ") as tmp:
        root = Path(tmp)
        folder = root / "empty"
        data = args.archive.read_bytes()
        skill = extract(files, data, args.sha256, folder)
        print(f"P1: {len(files)} files, {len(data)} bytes compressed, "
              f"{sum(map(len, files.values()))} unpacked")
        replay(skill, root / "original")
        replay(skill, root / "custom", custom=True)
        replay(skill, root / "restored")
        assert snapshot(folder) == files
        print("The extracted package is unchanged.")
