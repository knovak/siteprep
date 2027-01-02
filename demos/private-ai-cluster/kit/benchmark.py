"""Repeatable synthetic skill probes against one local OpenAI-compatible endpoint."""
import argparse
import csv
import hashlib
import json
import math
import random
import re
import time
from collections import Counter

from model import ROOT, infer, load_skills


def percentile(seq, p):
    return sorted(seq)[math.ceil(len(seq) * p) - 1] if seq else None


def summarize(rows):
    complete = [r for r in rows if "total_ms" in r]
    return {
        "attempts": len(rows), "errors": len(rows) - len(complete),
        "valid": sum(r["valid"] for r in rows), "correct": sum(r["correct"] for r in rows),
        "truncated": sum(r.get("finish") == "length" for r in rows),
        "per_skill": dict(Counter(r["skill"] for r in rows if r["correct"])),
        **{f"p{p}_{key}": percentile([r[key] for r in complete], p / 100)
           for key in ("first_ms", "total_ms") for p in (50, 95)}
    }


def trial(args, skills, cases, index, repeat):
    """One scored request. The serial comparison and the load test share this path."""
    case = cases[index]
    skill = skills[case["skill"]]
    row = dict(case=index + 1, skill=case["skill"], repeat=repeat, correct=False, valid=False)
    try:
        row.update(infer(args.port, args.model, skill, case["ticket"], timeout=args.timeout))
        row["valid"] = row["finish"] == "stop" and bool(re.fullmatch(skill["output"], row["answer"]))
        row["correct"] = row["valid"] and row["answer"] == case["expected"]
    except Exception as exc:
        row["error"] = type(exc).__name__
    return row


def run(args):
    skills = load_skills()
    path = ROOT / "cases.csv"
    cases = list(csv.DictReader(path.read_text(encoding="utf8").splitlines()))
    infer(args.port, args.model, skills["triage"], "I have an invoice question.", timeout=args.timeout)
    rows = []
    rng = random.Random(41)
    start = time.monotonic()
    for n in range(args.rounds):
        for i in rng.sample(range(len(cases)), len(cases)):
            rows.append(trial(args, skills, cases, i, n + 1))
    elapsed = time.monotonic() - start
    result = dict(model=args.model, revision=args.revision, platform=args.platform,
                  cases_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                  skills={k: v["digest"] for k, v in skills.items()}, seed=41,
                  rounds=args.rounds, seconds=round(elapsed, 3),
                  summary=summarize(rows), rows=rows)
    print(json.dumps(result, indent=2))
    return result["summary"]["errors"]


def options(description=__doc__):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--port", type=int, required=True, choices=range(1, 65536), metavar="1..65535")
    parser.add_argument("--model", required=True)
    parser.add_argument("--revision", required=True, help="Immutable weights/quantization reference")
    parser.add_argument("--platform", required=True, help="Engine, hardware and settings")
    parser.add_argument("--timeout", type=int, default=30, choices=range(1, 301), metavar="1..300")
    parser.add_argument("--rounds", type=int, default=3, choices=range(1, 101), metavar="1..100")
    return parser


if __name__ == "__main__":
    raise SystemExit(1 if run(options().parse_args()) else 0)
