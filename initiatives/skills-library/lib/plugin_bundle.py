"""Build or check a plugin ZIP from the committed skill folders at HEAD.

A bundle is a folder in work/ with bundle.json (name, version, description and
the exact version of each member skill) and README.md. The Claude manifest is
generated from bundle.json. Nothing is published.
"""

import argparse
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from zipfile import ZipFile

sys.dont_write_bytecode = True
from pilot import build, snapshot

HERE = Path(__file__).resolve().parents[1]
NAME = re.compile(r"[a-z][a-z0-9]*(-[a-z0-9]+)*")
VERSION = re.compile(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)")
SAFE_PATH = re.compile(r"[\w.-]+(/[\w.-]+)*")
FRONTMATTER = re.compile(r'---\nname: ([\w-]+)\ndescription: (.+)\nmetadata:\n  version: "([\d.]+)"\n---\n')
# Home folders and email addresses. Synthetic examples need neither.
PERSONAL = re.compile(rb"/Users/\w|/home/\w|[\w.+-]+@[\w-]+\.[a-z]{2,}", re.I)
PDF_STREAM = re.compile(rb"\bstream\r?\n.*?endstream", re.S)
REQUIRED = {"SKILL.md", "README.md", "CHANGELOG.md", "LICENSE"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def git(*args, repo=HERE):
    return subprocess.check_output(["git", *args], cwd=repo)


def committed(commit, path):
    """Read one folder from a commit. Links and executable files are refused."""
    files = {}
    for entry in git("ls-tree", "--full-tree", "-rz", f"{commit}:{path}").rstrip(b"\0").split(b"\0"):
        meta, name = entry.decode().split("\t", 1)
        mode, kind, oid = meta.split()
        require(mode == "100644" and kind == "blob", f"Unexpected type or permissions: {path}/{name}")
        files[name] = git("cat-file", "blob", oid)
    return files


def check_links(path, data, files):
    for link in re.findall(r"\]\(([^)]+)\)", data.decode()):
        target = os.path.normpath(os.path.join(os.path.dirname(path), link)).replace(os.sep, "/")
        require(target in files, f"{path}: broken link {link}")


def assemble(bundle, readme, license_text, members):
    """Return the plugin's files after checking every member against bundle.json."""
    require(set(bundle) == {"name", "version", "description", "author", "license", "skills"},
            "Unexpected or missing bundle.json fields")
    root = bundle["name"]
    require(NAME.fullmatch(root) and VERSION.fullmatch(bundle["version"]), "Invalid bundle name or version")
    require(len(bundle["skills"]) > 1 and set(members) == set(bundle["skills"]), "Members differ from bundle.json")

    manifest = {key: bundle[key] for key in ("name", "version", "description", "author", "license")}
    files = {".claude-plugin/plugin.json": (json.dumps(manifest, indent=2) + "\n").encode(),
             "README.md": readme, "LICENSE": license_text}
    for name, version in bundle["skills"].items():
        skill = members[name]
        require(REQUIRED <= set(skill), f"{name}: missing {sorted(REQUIRED - set(skill))}")
        require(skill["LICENSE"] == license_text, f"{name}: license differs from the repository license")
        header = FRONTMATTER.match(skill["SKILL.md"].decode())
        require(header and header[1] == name and header[3] == version, f"{name}: expected version {version}")
        require(len(header[2]) <= 1024 and ": " not in header[2] and " #" not in header[2],
                f"{name}: description is too long or is not plain YAML")
        files.update({f"skills/{name}/{path}": data for path, data in skill.items()})

    seen = set()
    for path, data in files.items():
        parts = path.lower().split("/")
        require(SAFE_PATH.fullmatch(path) and not {".", "..", "hooks", "__pycache__"} & set(parts)
                and path.lower() not in seen, f"Unsafe or duplicate path: {path}")
        seen.add(path.lower())
        # Encoded PDF streams match by chance. Check the rest, which holds the metadata.
        text = PDF_STREAM.sub(b"", data) if path.endswith(".pdf") else data
        require(not PERSONAL.search(text), f"{path}: possible personal data")
        if parts[-1] == "readme.md":
            check_links(path, data, files)
    return {f"{root}/{path}": files[path] for path in sorted(files)}


def candidate(name):
    commit = git("rev-parse", "HEAD").decode().strip()
    source = committed(commit, f"initiatives/skills-library/work/{name}")
    require(set(source) == {"bundle.json", "README.md"}, f"Unexpected files in work/{name}")
    bundle = json.loads(source["bundle.json"])
    require(bundle["name"] == name, "Bundle name differs from its folder")
    members = {skill: committed(commit, f".claude/skills/{skill}") for skill in bundle["skills"]}
    return assemble(bundle, source["README.md"], git("show", f"{commit}:LICENSE"), members)


def gemini_members(files):
    """Strip the plugin wrapper. Gemini expects one SKILL.md at the ZIP root."""
    members = {}
    for path, data in files.items():
        parts = path.split("/", 3)
        if len(parts) == 4 and parts[1] == "skills":
            _, _, name, relative = parts
            members.setdefault(name, {})[relative] = data
    for name, member in members.items():
        require(NAME.fullmatch(name) and REQUIRED <= set(member), f"Invalid standalone skill: {name}")
        for path, data in member.items():
            if path.lower().endswith("readme.md"):
                check_links(path, data, member)
    return members


def write_gemini(files, destination):
    """Create a new folder of verified, independent review ZIPs."""
    members = gemini_members(files)
    destination.mkdir()
    for name, member in members.items():
        archive = destination / f"{name}.zip"
        data = build(member)
        digest = sha256(data).hexdigest()
        with archive.open("xb") as out:
            out.write(data)
        with tempfile.TemporaryDirectory() as scratch:
            extract(member, archive.read_bytes(), digest, Path(scratch) / name)
        print(f"{digest}  {archive.name}")


def extract(files, data, digest, destination):
    """Compare the ZIP with its digest and the committed files, then unpack it."""
    require(sha256(data).hexdigest() == digest, "ZIP SHA-256 differs from the recorded digest")
    with ZipFile(BytesIO(data)) as archive:
        require(archive.namelist() == list(files), "Unexpected or missing ZIP entries")
        for entry in archive.infolist():
            require(entry.external_attr >> 16 == 0o100644 and archive.read(entry) == files[entry.filename],
                    f"Entry differs from committed source: {entry.filename}")
        destination.mkdir()
        archive.extractall(destination)
    require(snapshot(destination) == files, "Extracted files differ from committed source")
    if "SKILL.md" in files:
        return destination
    [root] = destination.iterdir()
    return root


def run_member_tests(root, scratch):
    """Run each skill's own tests in place, then in a copy with no plugin around it."""
    results = []
    for skill in sorted((root / "skills").iterdir()):
        alone = scratch / "alone" / skill.name
        for path, data in snapshot(skill).items():
            (alone / path).parent.mkdir(parents=True, exist_ok=True)
            (alone / path).write_bytes(data)
        for where, folder in (("in the plugin", skill), ("alone", alone)):
            run = subprocess.run([sys.executable, "-B", folder / "test/test_planner.py"],
                                 cwd=scratch, capture_output=True, text=True)
            require(run.returncode == 0, f"{skill.name} {where}: {run.stderr}")
            count = re.search(r"Ran (\d+) tests", run.stderr)[1]
            skipped = re.search(r"skipped=(\d+)", run.stderr)
            passed = int(count) - (int(skipped[1]) if skipped else 0)
            results.append(f"{skill.name} {where}: {passed} tests passed"
                           + (f", {skipped[1]} skipped without reportlab" if skipped else ""))
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("name", help="folder in work/, such as calendar-makers")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--build", type=Path, metavar="ZIP", help="write a new ZIP outside the checkout")
    mode.add_argument("--gemini-dir", type=Path, metavar="DIR",
                      help="write one root-level skill ZIP per member to a new directory outside the checkout")
    mode.add_argument("--archive", type=Path, metavar="ZIP", help="check a ZIP built earlier and run its tests")
    parser.add_argument("--sha256", help="digest recorded when the ZIP was built")
    args = parser.parse_args()
    if (args.archive is None) != (args.sha256 is None):
        parser.error("--archive and --sha256 must be supplied together")
    files = candidate(args.name)
    output = args.gemini_dir or args.build
    if output and HERE.parents[1] in output.resolve().parents:
        parser.error("Choose a new destination outside the checkout")
    if args.gemini_dir:
        write_gemini(files, args.gemini_dir)
        raise SystemExit(0)
    if args.build:
        data = build(files)
        with args.build.open("xb") as output:
            output.write(data)
        print(sha256(data).hexdigest())
        raise SystemExit(0)
    with tempfile.TemporaryDirectory(prefix="plugin check ") as temp:
        scratch = Path(temp)
        data = args.archive.read_bytes()
        root = extract(files, data, args.sha256, scratch / "plugin")
        print(f"{len(files)} files, {len(data)} bytes compressed, {sum(map(len, files.values()))} unpacked")
        print("\n".join(run_member_tests(root, scratch)))
        require(snapshot(scratch / "plugin") == files, "The tests changed the extracted plugin")
        print("The extracted plugin is unchanged.")
