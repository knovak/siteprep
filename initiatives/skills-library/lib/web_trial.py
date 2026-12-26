"""Prepare a disposable P4 upload or check a downloaded import locally."""

import argparse
from copy import copy
from datetime import datetime
from io import BytesIO
import json
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
from zipfile import ZipFile

sys.dont_write_bytecode = True
from pilot import FIXTURE, HELPER, HERE, candidate, checked_output, extract

NAME = "tag-bookmarks"
CUSTOM = "dimension: topic\nwater_policy\n"


def rename(path, data, name):
    if path == "SKILL.md":
        data = data.replace(b"name: tag-bookmarks\n", f"name: {name}\n".encode())
    elif path == "agents/openai.yaml":
        data = data.replace(b"$tag-bookmarks ", f"${name} ".encode())
    elif path == "README.md":
        data = data.replace(b"`tag-bookmarks`", f"`{name}`".encode())
        data = data.replace(b'/path/to/tag-bookmarks"', f'/path/to/{name}"'.encode())
    else:
        return data
    return data.replace(b"Tag bookmarks", name.encode(), 1)


def prepare(original, skill, destination):
    destination = destination.resolve()
    if HERE.parents[1] in destination.parents:
        raise ValueError("Choose a new directory outside the checkout")
    destination.mkdir(mode=0o700)
    name = f"{NAME}-test-{secrets.token_hex(4)}"
    upload = destination / f"{name}.zip"
    with ZipFile(upload, "x") as trial:
        for entry in original.infolist():
            path = entry.filename.removeprefix(NAME + "/")
            renamed = copy(entry)
            renamed.filename = f"{name}/{path}"
            trial.writestr(renamed, rename(path, original.read(entry), name))

    sample = (skill / FIXTURE).read_bytes()
    (destination / "export-sample.json").write_bytes(sample)
    (destination / "custom.txt").write_text(CUSTOM)
    picks = json.loads((skill / "examples/assignments.json").read_bytes())
    picks["items"][0]["tags"] = ["unknown_tag"]
    (destination / "invalid.json").write_text(json.dumps(picks, indent=2) + "\n")
    reordered = json.loads(sample)
    original_order = reordered["items"][:]
    while reordered["items"] == original_order:
        secrets.SystemRandom().shuffle(reordered["items"])
    path = destination / "reordered.json"
    path.write_text(json.dumps(reordered, indent=2) + "\n")
    sheet = json.loads(subprocess.check_output(["node", skill / HELPER, "prepare", path, "--quiet"]))
    print(f"Upload {upload.name}")
    print("Original fingerprint", picks["source_fingerprint"])
    print("Reordered fingerprint", sheet["source"]["fingerprint"])


def check(skill, source, download, custom, staged_name=None):
    # Text vocabulary names come from the filename. Use only an independently
    # observed upload name, never a path or a value taken from the download.
    if staged_name is not None and (
        not custom or not re.fullmatch(r"[0-9a-f]{8}-custom\.txt", staged_name)
    ):
        raise ValueError("--staged-name requires --custom and an eight-hex prefix on custom.txt")

    # Limit the trial to the sample in any order. Never run anything from a download.
    sample = json.loads((skill / FIXTURE).read_bytes())
    root = skill.parent
    snapshot = root / "input.json"
    snapshot.write_bytes(source.read_bytes())
    export = json.loads(snapshot.read_bytes())
    california = sample["items"][0]["url"]
    for doc in (sample, export):
        doc["items"] = sorted(doc["items"], key=lambda row: row["url"])
    if export != sample:
        raise ValueError("Expected the six original sample rows")

    result = checked_output(download)
    run = result["tagged_by"]["run_tag"]
    datetime.strptime(run, "tag_run:%Y-%m-%dT%H:%M:%S")
    choices = [{"ref": f"b{i:04d}", "tags": [t for t in row["tags"] if t != run]}
               for i, row in enumerate(result["items"], 1)]
    water = [row["url"] for row in result["items"] if "water_policy" in row["tags"]]
    if custom and water != [california]:
        raise ValueError("Expected water_policy only on the California article")

    # Replay with the reviewed helper to check the fingerprint, vocabulary, implications,
    # existing tags and exact output structure, apart from the two creation timestamps.
    picks = root / "choices.json"
    picks.write_text(json.dumps(choices))
    flags = []
    if custom:
        vocabulary = root / (staged_name or "custom.txt")
        vocabulary.write_text(CUSTOM)
        flags = ["--vocabulary", vocabulary]
    expected = root / "expected.json"
    subprocess.run(["node", skill / HELPER, "apply", snapshot, picks, *flags,
                    "--run-tag", run, "--quiet", "-o", expected], cwd=root, check=True)
    if result != checked_output(expected):
        raise ValueError("The download differs from a replay of its tags on this input")
    print("Verified six rows for", result["tagged_by"]["source_fingerprint"])
    for item, choice in zip(result["items"], choices):
        print(item["title"], choice["tags"])
    print("Review the choices and confirm the installed copy ran in the web app.")


def main():
    if not __debug__:
        raise SystemExit("Run without Python optimization to enable checks.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", required=True, type=Path, help="the original committed candidate ZIP")
    parser.add_argument("--sha256", required=True, help="independently recorded SHA-256 for that candidate")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("prepare").add_argument("destination", type=Path)
    verify = commands.add_parser("check")
    verify.add_argument("source", type=Path)
    verify.add_argument("download", type=Path)
    verify.add_argument("--custom", action="store_true")
    verify.add_argument("--staged-name", help="Claude's observed upload basename, e.g. 1234abcd-custom.txt")
    args = parser.parse_args()
    data = args.archive.read_bytes()
    with tempfile.TemporaryDirectory() as temp:
        skill = extract(candidate(), data, args.sha256, Path(temp) / "copy")
        if args.command == "prepare":
            with ZipFile(BytesIO(data)) as archive:
                prepare(archive, skill, args.destination)
        else:
            check(skill, args.source, args.download, args.custom, args.staged_name)


if __name__ == "__main__":
    try:
        main()
    except (AssertionError, AttributeError, OSError, KeyError, TypeError, ValueError,
            subprocess.CalledProcessError) as error:
        sys.exit(f"Trial failed: {str(error) or 'invalid timestamps'}")
