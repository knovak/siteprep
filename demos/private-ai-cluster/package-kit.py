"""Validate local references and compare or rebuild the downloadable lab archive."""
import argparse
import io
import re
import subprocess
import sys
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
ARTIFACTS = [
    "kit/README.md", "kit/harness.py", "kit/client.py", "kit/model.py",
    "kit/test_harness.py", "kit/cases.csv", "kit/benchmark.py", "kit/replay.sh", "kit/evidence.py",
    "kit/loadtest.py", "kit/test_loadtest.py",
    "kit/showback.py", "kit/test_showback.py", "kit/example-usage.json",
    "kit/alerts.yml", "kit/alerts.test.yml", "kit/prometheus.example.yml",
    "simulation.js", "evidence.js", "check-simulation.cjs", "assets/survival.svg",
    "results/scenarios.csv", "results/survival.csv",
    "results/smol.json", "results/qwen.json", "results/qwen3.json",
    "results/mistral.json", "results/load.json",
]
for name in ("match-id", "triage", "extract-id"):
    ARTIFACTS.extend(f"kit/skills/{name}/{item}" for item in ("SKILL.md", "policy.json"))


def package():
    # Only the explicit allowlist above is eligible. No live keys, state or model files.
    result = io.BytesIO()
    with zipfile.ZipFile(result, "w") as archive:
        for name in sorted(ARTIFACTS):
            path = ROOT / name
            if path.resolve() != path or not path.is_file():
                raise ValueError(f"Unexpected path {name}")
            entry = zipfile.ZipInfo(name, (2026, 12, 24, 0, 0, 0))
            entry.create_system = 3
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = (0o100755 if name.endswith(".sh") else 0o100644) << 16
            archive.writestr(entry, path.read_bytes())
    return result.getvalue()


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.anchors = set()
        self.links = []
        self.name = path.name
        self.feed(path.read_text(encoding="utf8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        item = dict(attrs)
        if "id" in item:
            if item["id"] in self.anchors:
                raise ValueError(f"Duplicate anchor on {self.name}: {item['id']}")
            self.anchors.add(item["id"])
        for key in ("href", "src"):
            if key in item:
                self.links.append(item[key])


def references():
    pages = {path.name: Page(path) for path in ROOT.glob("*.html")}
    pages["lab.html"].anchors.update(("queue", "sharing", "memory", "cost", "policy", "outage", "home",
                                      "balanced", "host", "combined"))
    pages["talks.html"].anchors.add("all")
    count = 0
    for name, page in pages.items():
        for link in page.links:
            parsed = urlsplit(link)
            if parsed.scheme == "https" and parsed.netloc:
                continue
            target = unquote(parsed.path) or name
            resolved = (ROOT / target).resolve()
            if parsed.scheme or parsed.netloc or not resolved.is_relative_to(ROOT) or not resolved.is_file():
                raise ValueError(f"Missing or unsafe asset on {name}: {link}")
            fragment = unquote(parsed.fragment)
            if fragment and fragment not in pages[target].anchors:
                raise ValueError(f"Missing anchor on {name}: {link}")
            count += 1
    for asset in re.findall(r'url\("([^"]+)"\)', (ROOT / "style.css").read_text()):
        if not (ROOT / asset).is_file():
            raise ValueError(f"Missing stylesheet asset {asset}")
    print(f"Checked {count} local links and assets on {len(pages)} pages.")


def check_or_write(name, data, write):
    path = ROOT / name
    if write:
        path.write_bytes(data)
    if not path.is_file() or data != path.read_bytes():
        raise ValueError(f"Stale {name}. Review the source and rerun with --write.")
    print(f"Verified {name}")


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--write", action="store_true", help="Refresh evidence.js and kit.zip")
    options = args.parse_args()
    fresh = subprocess.check_output([sys.executable, "-B", ROOT / "kit/evidence.py"], cwd=ROOT)
    check_or_write("evidence.js", fresh, options.write)
    check_or_write("kit.zip", package(), options.write)
    references()


if __name__ == "__main__":
    main()
