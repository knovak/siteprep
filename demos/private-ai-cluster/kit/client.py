"""For the single-operator lab only. Supply synthetic examples on the command line."""
import argparse
import http.client
import json
from pathlib import Path

from harness import PEOPLE


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("user", choices=(*PEOPLE, "metrics"))
    p.add_argument("path", choices=["/run", "/job", "/usage", "/metrics", "/audit",
                                   "/propose", "/inspect", "/approve", "/reject"])
    p.add_argument("body", nargs="?", default="{}")
    p.add_argument("--state", type=Path, default=Path.home() / ".cluster-lab")
    p.add_argument("--port", type=int, default=8765)
    p.add_argument("--json", action="store_true", help="Write only the JSON response to stdout")
    args = p.parse_args()
    if args.user == "metrics" and (args.path != "/metrics" or args.body != "{}" or args.json):
        p.error("Use metrics /metrics for a text scrape")
    key = (args.state / (args.user + ".key")).read_text()
    conn = http.client.HTTPConnection("127.0.0.1", args.port, timeout=45)
    try:
        if args.user == "metrics":
            conn.request("GET", "/metrics", headers={"Authorization": "Bearer " + key})
            response = conn.getresponse()
            print(response.read().decode(), end="")
            return 0 if response.status == 200 else 1
        conn.request("POST", args.path, json.dumps(json.loads(args.body)),
                     {"Content-Type": "application/json", "Authorization": "Bearer " + key})
        response = conn.getresponse()
        payload = json.dumps(json.load(response), indent=2)
        print(payload if args.json else f"{response.status} {payload}")
        return 0 if 200 <= response.status < 300 else 1
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
