"""Allocate a closed cost pool to projects. This demonstration issues no charges."""
import argparse
import json
import re
from fractions import Fraction
from pathlib import Path


def check(condition, message):
    if not condition:
        raise ValueError(message)


def unique(pairs):
    result = dict(pairs)
    check(len(result) == len(pairs), "Duplicate JSON field")
    return result


def number(value, minimum=0):
    return type(value) is int and value >= minimum


def identifier(value):
    return isinstance(value, str) and re.fullmatch("[A-Za-z0-9_-]{1,64}", value)


def roster(names):
    check(isinstance(names, list) and names and all(identifier(n) for n in names)
          and len(names) == len(set(names)), "Expected a nonempty list of unique IDs")
    return sorted(names)


def statement(data):
    check(set(data) == {"period", "seconds", "rate_version", "currency", "local_cents", "projects",
                         "devices", "intervals", "provider_receipts"}, "Check the period schema")
    check(identifier(data["period"]) and identifier(data["rate_version"]), "Expected period and rate IDs")
    projects, devices = roster(data["projects"]), roster(data["devices"])
    local, duration = data["local_cents"], data["seconds"]
    check(data["currency"] == "USD" and number(local) and number(duration, 1), "Invalid cost or duration")
    used = {p: Fraction(0) for p in projects}
    end_by_device = dict.fromkeys(devices, 0)
    # Intervals for a device must already be in chronological order. Gaps are idle.
    for row in data["intervals"]:
        check(set(row) == {"device", "start", "end", "weights"}, "Check the interval schema")
        gpu, start, end = row["device"], row["start"], row["end"]
        check(gpu in devices and number(start) and number(end) and
              end_by_device[gpu] <= start < end <= duration, "Invalid or overlapping GPU interval")
        end_by_device[gpu] = end
        weights = row["weights"]
        check(isinstance(weights, dict) and weights and set(weights) <= set(projects)
              and all(number(w, 1) for w in weights.values()), "Invalid project weights")
        total_weight = sum(weights.values())
        for project, weight in weights.items():
            used[project] += Fraction((end - start) * weight, total_weight)

    external = dict.fromkeys(projects, 0)
    receipts = set()
    for receipt in data["provider_receipts"]:
        check(set(receipt) == {"id", "project", "cents"}, "Check the provider receipt schema")
        ref, project, amount = receipt["id"], receipt["project"], receipt["cents"]
        check(identifier(ref) and ref not in receipts and project in external and number(amount),
              "Invalid or duplicate provider receipt")
        receipts.add(ref)
        external[project] += amount

    # Charge each physical second only once. Use exact fractions until final rounding.
    total = sum(used.values())
    target = local if total else 0
    exact = {p: used[p] * target / (total or 1) for p in projects}
    allocation = {p: int(exact[p]) for p in projects}
    remainder = target - sum(allocation.values())
    ranked = sorted(projects, key=lambda p: (allocation[p] - exact[p], p))
    for p in ranked[:remainder]:
        allocation[p] += 1
    rows = [dict(project=p, gpu_seconds=str(used[p]), gpu_hours=round(float(used[p] / 3600), 6),
                 local_cents=allocation[p], external_cents=external[p],
                 total_cents=allocation[p] + external[p]) for p in projects]
    fleet = local + sum(external.values())
    check(sum(row["total_cents"] for row in rows) + local - target == fleet, "Unbalanced statement")
    return dict(period=data["period"], rate_version=data["rate_version"], currency="USD",
                occupied_gpu_seconds=int(total), available_calendar_gpu_seconds=len(devices) * duration,
                platform_cents=local - target, provider_receipts=len(receipts), total_cents=fleet, projects=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    try:
        source = json.loads(args.source.read_text(encoding="utf8"), object_pairs_hook=unique)
        print(json.dumps(statement(source), indent=2))
    except (OSError, TypeError, ValueError, KeyError) as error:
        parser.error(str(error))
