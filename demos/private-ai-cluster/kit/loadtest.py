"""Closed-loop sweep of short synthetic jobs on an isolated local test worker."""
import csv
import hashlib
import json
import random
import time
from concurrent.futures import ThreadPoolExecutor

from benchmark import options, percentile, summarize, trial
from model import ROOT, infer, load_skills


def summary(blocks):
    rows = [row for block in blocks for row in block["rows"]]
    seconds = sum(block["elapsed_ns"] for block in blocks) / 1e9
    result = summarize(rows)
    result.update(
        wall_s=round(seconds, 3),
        completed_per_min=round(60 * (result["attempts"] - result["errors"]) / seconds, 2),
        correct_per_min=round(60 * result["correct"] / seconds, 2),
        p99_total_ms=percentile([r["total_ms"] for r in rows if "total_ms" in r], .99),
    )
    return result


def schedule(levels, rounds, count):
    """Rotate level order. Keep the shuffled case order equal within each round."""
    rng = random.Random(41)
    for n in range(rounds):
        order = rng.sample(range(count), count)
        offset = n % len(levels)
        for clients in levels[offset:] + levels[:offset]:
            yield n + 1, clients, order


def run(args):
    skills = load_skills()
    path = ROOT / "cases.csv"
    cases = list(csv.DictReader(path.read_text(encoding="utf8").splitlines()))
    infer(args.port, args.model, skills["triage"], "I have an invoice question.", timeout=args.timeout)
    blocks = []
    for repeat, clients, order in schedule(args.levels, args.rounds, len(cases)):
        # Each thread takes its next ticket immediately. Drain before changing the level.
        start = time.monotonic_ns()
        with ThreadPoolExecutor(max_workers=clients) as pool:
            jobs = [pool.submit(trial, args, skills, cases, i, repeat) for i in order]
            rows = [job.result() for job in jobs]
        elapsed = time.monotonic_ns() - start
        blocks.append(dict(clients=clients, repeat=repeat, elapsed_ns=elapsed, rows=rows))
    measurements = {str(k): summary([b for b in blocks if b["clients"] == k]) for k in args.levels}
    return dict(model=args.model, revision=args.revision, platform=args.platform,
                cases_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                skills={k: v["digest"] for k, v in skills.items()},
                seed=41, rounds=args.rounds, levels=args.levels, timeout_s=args.timeout,
                measurements=measurements, blocks=blocks)


if __name__ == "__main__":
    parser = options(__doc__)
    parser.add_argument("--levels", type=int, nargs="+", default=[1, 4, 8],
                        choices=range(1, 17), metavar="1..16", help="Maximum simultaneous requests")
    args = parser.parse_args()
    if len(set(args.levels)) != len(args.levels):
        parser.error("Each concurrency level must be distinct")
    report = run(args)
    print(json.dumps(report, indent=2))
    raise SystemExit(1 if any(r["errors"] for r in report["measurements"].values()) else 0)
