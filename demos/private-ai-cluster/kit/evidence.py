"""Regenerate compact browser evidence from recorded CPU measurements and local drills."""
import csv
import hashlib
import json
import re
import tempfile
from pathlib import Path

from benchmark import summarize
from loadtest import schedule, summary
from harness import PEOPLE, Service, init, writer, snapshot, recover, verify, head, release
from model import ROOT, load_skills, match_id


def drills():
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp) / "live"
        init(directory, cap=60)
        service = Service(directory)
        tokens = {name: (directory / (name + ".key")).read_text() for name in PEOPLE}
        traces = {}
        labels = {}

        def call(title, user, path, **payload):
            status, result = service.request(tokens[user], path, payload)
            # Replace random per-run metadata with stable display identifiers.
            if result.get("job"):
                labels.setdefault(result["job"], "job-" + str(len(labels) + 1))
            brief = {k:labels.get(str(v), v) for k,v in result.items()
                     if k not in ("digest","expires","preview","latency_ms")}
            if "preview" in result:
                brief["ticket"] = result["preview"]["ticket"]
            traces.setdefault(title, []).append([user, path, status, brief])
            return result

        sample = dict(skill="triage", fixture="fan", route="quick", nonce="d1")
        title = "Retry and isolation"
        job = call(title, "alice", "/run", **sample)["job"]
        call(title, "alice", "/run", **sample)
        call(title, "alice", "/run", **(sample | {"fixture":"login"}))
        call(title, "cleo", "/job", job=job)
        call(title, "alice", "/usage")
        title = "External review"
        call(title, "alice", "/propose", job=job)
        p = call(title, "dev", "/inspect", job=job)
        call(title, "alice", "/approve", job=job, digest=p["digest"])
        call(title, "dev", "/approve", job=job, digest="different")
        call(title, "dev", "/approve", job=job, digest=p["digest"])
        call(title, "dev", "/approve", job=job, digest=p["digest"])
        title = "Private ticket"
        job = call(title, "ben", "/run", skill="triage", route="quick", text="One fan has stopped spinning.", nonce="d2")["job"]
        call(title, "ben", "/propose", job=job)
        call(title, "cleo", "/run", **(sample | {"route":"review"}))
        title = "Unknown outcome"
        service.runner = lambda *args: (_ for _ in ()).throw(TimeoutError())
        heavy = sample | {"route":"review", "nonce":"d3"}
        call(title, "alice", "/run", **heavy)
        call(title, "alice", "/run", **heavy)
        call(title, "ben", "/run", **sample)
        call(title, "ben", "/usage")
        title = "Project skill grant"
        service.runner = service.call
        request = dict(skill="extract-id", route="quick", text="Check INC-3456.", nonce="new")
        digest = service.skills["extract-id"]["digest"]
        call(title, "cleo", "/run", **request)
        release(directory, "grant", "birch", "extract-id", digest)
        call(title, "cleo", "/run", **request)
        release(directory, "withdraw", "birch", "extract-id", digest)
        call(title, "cleo", "/run", **(request | {"nonce":"after"}))
        call(title, "cleo", "/usage")
        copy = Path(temp) / "copy"
        copy.mkdir()
        anchor = snapshot(directory,copy / "state.db")
        with writer(copy) as db:
            verify(db, anchor)
        recover(copy)
        with writer(copy) as db:
            verify(db, head(db))
        return traces


def verify_load(cases, skills, reference):
    """Check the independent client sweep against the serial run's artifact pins."""
    load = json.loads((ROOT.parent / "results/load.json").read_text())
    for key in ("cases_sha256", "revision", "seed", "rounds"):
        assert load[key] == reference[key], key
    # The deterministic rule was installed after the first serial runs.
    assert all(skills[k]["digest"] == v for k, v in load["skills"].items())
    for skill in {c["skill"] for c in cases}:
        assert load["skills"][skill] == reference["skills"][skill]
    assert load["model"] == "load" and load["levels"] == [1, 4, 8]
    blocks = load["blocks"]
    plan = list(schedule(load["levels"], load["rounds"], len(cases)))
    assert len(blocks) == len(plan)
    for block, (repeat, clients, order) in zip(blocks, plan):
        assert block["clients"] == clients and block["repeat"] == repeat
        assert block["elapsed_ns"] > 0
        assert [r["case"] - 1 for r in block["rows"]] == order
        for row in block["rows"]:
            case = cases[row["case"] - 1]
            assert row["skill"] == case["skill"] and row["repeat"] == repeat
            assert 0 <= row["first_ms"] <= row["total_ms"] <= block["elapsed_ns"] / 1e6 + .01
            skill = skills[row["skill"]]
            assert 1 <= row["output_tokens"] <= skill["max_tokens"]
            valid = row["finish"] == "stop" and bool(re.fullmatch(skill["output"], row["answer"]))
            assert row["valid"] == valid
            assert row["correct"] == (valid and row["answer"] == case["expected"])
    assert load["measurements"] == {
        str(k): summary([b for b in blocks if b["clients"] == k]) for k in load["levels"]}
    return load["measurements"]


def evidence():
    skills = load_skills()
    path = ROOT / "cases.csv"
    cases = list(csv.DictReader(path.read_text(encoding="utf8").splitlines()))
    for case in cases:
        case["answers"] = {}
        if case["skill"] == "extract-id":
            case["rule"] = match_id(case["ticket"])
    measures = {}
    for model in ("smol", "qwen", "qwen3", "mistral"):
        report = json.loads((ROOT.parent / f"results/{model}.json").read_text())
        assert report["cases_sha256"] == hashlib.sha256(path.read_bytes()).hexdigest()
        assert all(report["skills"][k] == skills[k]["digest"] for k in {c["skill"] for c in cases})
        assert all(skills[k]["digest"] == v for k, v in report["skills"].items())
        assert report["model"] == model and report["summary"] == summarize(report["rows"])
        assert report["rounds"] == 3 and report["summary"]["errors"] == 0
        assert re.fullmatch(r"sha256:[0-9a-f]{64}", report["revision"])
        seen = set()
        for row in report["rows"]:
            assert 1 <= row["case"] <= len(cases) and 1 <= row["repeat"] <= 3
            case = cases[row["case"] - 1]
            assert row["skill"] == case["skill"]
            assert (row["case"],row["repeat"]) not in seen
            seen.add((row["case"],row["repeat"]))
            assert 0 <= row["first_ms"] <= row["total_ms"]
            skill = skills[row["skill"]]
            assert 1 <= row["output_tokens"] <= skill["max_tokens"]
            answer = row["answer"]
            assert row["valid"] == (bool(re.fullmatch(skill["output"], answer)) and row["finish"] == "stop")
            assert row["correct"] == (answer == case["expected"] and row["valid"])
            case["answers"].setdefault(model, []).append(answer)
        assert len(seen) == len(cases)*3
        # Distinct-case bars assume exact repeatability on these recorded runs.
        assert all(len(set(c["answers"][model])) == 1 for c in cases)
        measures[model] = report["summary"]
        if model == "qwen":
            load = verify_load(cases, skills, report)
    assert all(c["rule"] == c["expected"] for c in cases if "rule" in c)
    return {"drills":drills(), "cases":cases, "models":measures, "load":load}


if __name__ == "__main__":
    print("window.Evidence = " + json.dumps(evidence(), indent=2) + ";")
