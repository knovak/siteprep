"""Local reference service. Run 'python3 harness.py demo' or see README.md."""
import argparse
import hashlib
import hmac
import http.server
import json
import os
import re
import secrets
import shutil
import sqlite3
import tempfile
import threading
import time
from contextlib import contextmanager
from pathlib import Path

from model import infer, load_skills, match_id

# Fictional people and fixed public test data. No caller-supplied label can permit export.
PEOPLE = {
    "alice": ("atlas", "member"), "ben": ("atlas", "member"),
    "cleo": ("birch", "member"), "dev": ("atlas", "reviewer"),
    "eve": ("ops", "auditor")
}
PUBLIC = {"fan": "One fan has stopped spinning.", "login": "I cannot log in."}
RATES = {"quick": 1, "review": 3, "rule": 0}  # demonstration credits per emitted token
STARTER = {"atlas": ("triage", "match-id", "extract-id"), "birch": ("triage", "match-id")}
GENESIS = "0" * 64
SCHEMA = """
CREATE TABLE people(name TEXT PRIMARY KEY, team TEXT, role TEXT, token TEXT UNIQUE, enabled INTEGER);
CREATE TABLE budget(team TEXT PRIMARY KEY, cap INTEGER, spent INTEGER DEFAULT 0, held INTEGER DEFAULT 0,
                    CHECK (spent>=0 AND held>=0 AND spent+held<=cap));
CREATE TABLE jobs(id TEXT PRIMARY KEY, actor TEXT, team TEXT, nonce TEXT, fingerprint TEXT,
                  skill TEXT, digest TEXT, grant_id TEXT, route TEXT, model TEXT, fixture TEXT, state TEXT,
                  reserved INTEGER, used INTEGER DEFAULT 0, latency_ms INTEGER, UNIQUE(actor,nonce));
CREATE TABLE reviews(job TEXT PRIMARY KEY REFERENCES jobs(id), payload TEXT, expires INTEGER,
                     state TEXT, reviewer TEXT);
CREATE TABLE audit(seq INTEGER PRIMARY KEY, event TEXT, hash TEXT);
CREATE TABLE registry(team TEXT REFERENCES budget(team), skill TEXT, digest TEXT, grant_id TEXT UNIQUE,
                      PRIMARY KEY(team, skill));
CREATE TABLE config(key TEXT PRIMARY KEY, value TEXT);
"""


def encode(data):
    return json.dumps(data, separators=(",", ":"), sort_keys=True, allow_nan=False)


def unique_fields(pairs):
    data = dict(pairs)
    if len(data) != len(pairs):
        raise ValueError("Repeated field")
    return data


def sha(value):
    return hashlib.sha256(value.encode()).hexdigest()


def head(db):
    row = db.execute("SELECT hash FROM audit ORDER BY seq DESC LIMIT 1").fetchone()
    return row[0] if row else GENESIS


def event(db, actor, action, **fields):
    data = encode(dict(at=int(time.time()), actor=actor, action=action, **fields))
    db.execute("INSERT INTO audit(event,hash) VALUES (?,?)", (data, sha(head(db) + data)))


def verify(db, anchor):
    previous = GENESIS
    if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
        raise ValueError("Database integrity failure")
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("Broken reference")
    for i, (seq, data, digest) in enumerate(db.execute("SELECT * FROM audit ORDER BY seq"), 1):
        if seq != i or digest != sha(previous + data):
            raise ValueError("Broken audit chain")
        previous = digest
    if previous == GENESIS or not hmac.compare_digest(previous, anchor):
        raise ValueError("Audit head mismatch")
    for team, spent, held in db.execute("SELECT team,spent,held FROM budget"):
        totals = db.execute("""SELECT coalesce(sum(used),0),
            coalesce(sum(CASE WHEN state='running' THEN reserved ELSE 0 END),0)
            FROM jobs WHERE team=?""", (team,)).fetchone()
        if tuple(totals) != (spent, held):
            raise ValueError("Usage mismatch")
    return previous


def new_token(directory, name):
    token = secrets.token_urlsafe(32)
    with (directory / f"{name}.key").open("x", encoding="utf8") as key:
        os.chmod(key.name, 0o600)
        key.write(token)
    return sha(token)


def issue(db, team, name, digest):
    # A new ID prevents a reinstatement of identical bytes from reviving old work.
    grant_id = secrets.token_hex(12)
    db.execute("INSERT INTO registry VALUES(?,?,?,?)", (team, name, digest, grant_id))
    event(db, "operator", "grant", team=team, skill=name, digest=digest, grant_id=grant_id)


def release(directory, action, team, name, digest, skills=None):
    """Operator CLI only. A team can have one approved release per skill."""
    if team not in STARTER or action not in ("grant", "withdraw"):
        raise ValueError("Unknown project or action")
    if action == "grant":
        catalog = load_skills() if skills is None else skills
        if name not in catalog or digest != catalog[name]["digest"]:
            raise ValueError("Review and supply the exact installed digest")
    with writer(directory) as db:
        row = db.execute("SELECT * FROM registry WHERE team=? AND skill=?", (team, name)).fetchone()
        if action == "grant":
            if row:
                raise ValueError("Withdraw the existing project grant first")
            issue(db, team, name, digest)
        else:
            if not row or row["digest"] != digest:
                raise ValueError("Supply the exact registered digest")
            db.execute("DELETE FROM registry WHERE grant_id=?", (row["grant_id"],))
            db.execute("""UPDATE reviews SET state='expired' WHERE state='pending'
                          AND job IN (SELECT id FROM jobs WHERE grant_id=?)""", (row["grant_id"],))
            event(db, "operator", "withdraw", **dict(row))


def inventory(directory):
    installed = {k: s["digest"] for k, s in load_skills().items()}
    with writer(directory) as db:
        grants = [dict(row) for row in db.execute("SELECT * FROM registry ORDER BY team,skill")]
    return {"installed": installed, "grants": grants}


def init(directory, cap=300, skills=None):
    directory.mkdir(mode=0o700, parents=True, exist_ok=False)
    db = sqlite3.connect(directory / "state.db")
    try:
        db.executescript(SCHEMA)
        for name, (team, role) in PEOPLE.items():
            digest = new_token(directory, name)
            db.execute("INSERT INTO people VALUES(?,?,?,?,1)", (name, team, role, digest))
        db.execute("INSERT INTO config VALUES('metrics',?)", (new_token(directory, "metrics"),))
        db.execute("INSERT INTO config VALUES('mac',?)", (secrets.token_hex(32),))
        event(db, "operator", "initialize", cap=cap)
        catalog = load_skills() if skills is None else skills
        for team, allowed in STARTER.items():
            db.execute("INSERT INTO budget(team,cap) VALUES(?,?)", (team, cap))
            for name in allowed:
                if name in catalog:
                    issue(db, team, name, catalog[name]["digest"])
        db.commit()
    finally:
        db.close()


@contextmanager
def writer(directory):
    if not (directory / "state.db").is_file():
        raise ValueError("Initialize the state directory first")
    db = sqlite3.connect(directory / "state.db", timeout=5)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("BEGIN IMMEDIATE")
        yield db
        db.commit()
    finally:
        db.close()


def snapshot(directory, destination):
    if not (directory / "state.db").is_file():
        raise ValueError("Missing state")
    with destination.open("xb"):
        os.chmod(destination, 0o600)
    src = sqlite3.connect(directory / "state.db")
    dest = sqlite3.connect(destination)
    try:
        src.backup(dest)
        return verify(dest, head(dest))
    finally:
        src.close()
        dest.close()


def file_digest(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def backup(directory, destination):
    return snapshot(directory, destination) + "." + file_digest(destination)


def verify_backup(path, record):
    """Trust the separately stored checkpoint. Open a self-contained backup read-only."""
    if not re.fullmatch(r"[a-f0-9]{64}\.[a-f0-9]{64}", record):
        raise ValueError("Provide the original audit and file checkpoint")
    audit, digest = record.split(".")
    if not hmac.compare_digest(digest, file_digest(path)):
        raise ValueError("Backup file checksum mismatch")
    db = sqlite3.connect(path.resolve().as_uri() + "?mode=ro&immutable=1", uri=True)
    try:
        return verify(db, audit)
    finally:
        db.close()


def restore(directory, source, record, revocations):
    """Rehearsal in a fresh directory. Keep the previous state and original backup intact."""
    if directory.exists() or directory.is_symlink():
        raise FileExistsError("Restore to an unused directory")
    if not isinstance(revocations, list) or any(
            not isinstance(name, str) or name not in (*PEOPLE, "metrics") for name in revocations):
        raise ValueError("Supply a JSON array of revoked test identities")
    directory.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with tempfile.TemporaryDirectory(dir=directory.parent) as staging:
        target = Path(staging) / "restored"
        target.mkdir(mode=0o700)
        database = target / "state.db"
        shutil.copyfile(source, database)
        database.chmod(0o600)
        verify_backup(database, record)
        with writer(target) as db:
            people = db.execute("SELECT name,team,role,enabled FROM people").fetchall()
            if {name:(team, role) for name, team, role, enabled in people} != PEOPLE:
                raise ValueError("Unexpected account roster")
            for name, team, role, enabled in people:
                if enabled and name not in revocations:
                    token = new_token(target, name)
                    db.execute("UPDATE people SET token=? WHERE name=?", (token, name))
                else:
                    db.execute("UPDATE people SET enabled=0,token=NULL WHERE name=?", (name,))
            if "metrics" in revocations:
                db.execute("DELETE FROM config WHERE key='metrics'")
            elif db.execute("SELECT 1 FROM config WHERE key='metrics'").fetchone():
                db.execute("UPDATE config SET value=? WHERE key='metrics'", (new_token(target, "metrics"),))
            # An old grant may have been withdrawn after the backup cutoff.
            cleared = db.execute("DELETE FROM registry").rowcount
            event(db, "operator", "restore", checkpoint=record, revoked=sorted(set(revocations)),
                  cleared_grants=cleared)
        recover(target)
        with writer(target) as db:
            result = verify(db, head(db))
        target.rename(directory)
        return result


def recover(directory):
    """Offline only. Account conservatively after an interrupted dispatch."""
    with writer(directory) as db:
        for jid, team, amount in db.execute("SELECT id,team,reserved FROM jobs WHERE state='running'").fetchall():
            db.execute("UPDATE jobs SET state='uncertain',used=reserved WHERE id=?", (jid,))
            db.execute("UPDATE budget SET held=held-?,spent=spent+? WHERE team=?", (amount, amount, team))
            event(db, "operator", "reconcile_required", job=jid, credits=amount)
        db.execute("UPDATE reviews SET state='expired' WHERE state='pending'")
        event(db, "operator", "recovery")


def reconcile(directory, job, used, reference):
    """Keep the original usage event. Release only the verified excess, once."""
    if not re.fullmatch("[A-Za-z0-9_-]{1,64}", reference):
        raise ValueError("Supply an opaque receipt or incident ID")
    with writer(directory) as db:
        row = db.execute("""SELECT team,used FROM jobs
                            WHERE id=? AND state='uncertain'""", (job,)).fetchone()
        if not row or type(used) is not int or not 0 <= used <= row["used"]:
            raise ValueError("Requires an uncertain job and verified credits within its hold")
        refund = row["used"] - used
        db.execute("UPDATE budget SET spent=spent-? WHERE team=?", (refund, row["team"]))
        db.execute("UPDATE jobs SET state='reconciled',used=? WHERE id=?", (used, job))
        event(db, "operator", "adjustment", job=job, credit_delta=-refund,
              credits=used, reference=reference)
        return refund


def fixture_model(route, skill, ticket):
    """Deterministic test double. Only the local model client performs inference."""
    if "INC-" in skill["prompt"]:
        answer = match_id(ticket)
    elif re.search("fan|disk|power", ticket, re.I):
        answer = "HARDWARE"
    elif re.search("invoice|charge|refund", ticket, re.I):
        answer = "BILLING"
    else:
        answer = "ACCESS"
    return dict(answer=answer, output_tokens=3, finish="stop")


def exposition(db):
    """Low-cardinality demonstration metrics. Keep all request and actor IDs out."""
    lines = []

    def metric(name, help_text, kind, samples):
        base = "cluster_lab_" + name
        lines.extend([f"# HELP {base} {help_text}", f"# TYPE {base} {kind}"])
        for labels, value in samples:
            lines.append(f"{base}{{{labels}}} {value}")

    counts = {(r, s): n for r, s, n in db.execute(
        "SELECT route,state,count(*) FROM jobs GROUP BY route,state")}
    for state in ("running", "uncertain"):
        metric(state + "_jobs", f"Number of jobs currently {state}.", "gauge",
               [(f'route="{r}"', counts.get((r, state), 0)) for r in RATES])
    finished = []
    for route in RATES:
        for state in ("done", "busy", "uncertain", "revoked", "invalid_output"):
            n = counts.get((route, state), 0)
            if state == "uncertain":
                # A correction clears the outstanding gauge but preserves the original outcome.
                n += counts.get((route, "reconciled"), 0)
            finished.append((f'route="{route}",outcome="{state}"', n))
    metric("terminal_jobs_total", "Admitted jobs by initial terminal outcome.", "counter", finished)
    budgets = db.execute("SELECT team,cap,held,spent FROM budget ORDER BY team").fetchall()
    for idx, name in enumerate(("limit", "held", "spent"), 1):
        metric(name + "_credits", f"Current project {name} in demo credits.", "gauge",
               [(f'project="{row[0]}"', row[idx]) for row in budgets])
    return "\n".join(lines) + "\n"


class Service:
    def __init__(self, directory, endpoints=None, skills=None, runner=None):
        self.directory = directory
        self.skills = skills or load_skills()
        self.endpoints = endpoints or {}
        self.runner = runner or self.call
        self.slots = {route: threading.BoundedSemaphore(1) for route in RATES}

    def call(self, route, skill, text):
        if not self.endpoints:
            return fixture_model(route, skill, text)
        port, model = self.endpoints[route]
        return infer(port, model, skill, text)

    def scrape(self, token):
        with writer(self.directory) as db:
            if not db.execute("SELECT 1 FROM config WHERE key='metrics' AND value=?",
                              (sha(token),)).fetchone():
                event(db, "unknown", "deny", reason="scrape_denied")
                return 401, "unauthenticated\n"
            event(db, "metrics", "scrape")
            return 200, exposition(db)

    def request(self, token, path, data):
        with writer(self.directory) as db:
            user = db.execute("SELECT * FROM people WHERE enabled=1 AND token=?", (sha(token),)).fetchone()
            actor = user["name"] if user else "unknown"

            def denied(reason, code=403):
                event(db, actor, "deny", reason=reason)
                return code, {"error": reason}

            if not user:
                return denied("unauthenticated", 401)
            team, role = user["team"], user["role"]
            if not isinstance(data, dict) or any(type(v) is not str for v in data.values()):
                return denied("bad_request", 400)
            if path == "/audit" and role == "auditor" and not data:
                rows = db.execute("SELECT * FROM audit ORDER BY seq DESC LIMIT 100").fetchall()
                event(db, actor, "audit_read")
                return 200, [dict(seq=s, event=json.loads(e), hash=h) for s, e, h in reversed(rows)]
            if path == "/metrics" and role == "auditor" and not data:
                states = db.execute("""SELECT route,state,count(*),sum(used),round(avg(latency_ms),1)
                                       FROM jobs GROUP BY route,state""")
                summary = [dict(route=r, state=s, count=c, credits=u, mean_ms=m)
                           for r, s, c, u, m in states]
                event(db, actor, "metrics_read")
                return 200, summary
            if path == "/usage" and role == "member" and not data:
                row = db.execute("SELECT * FROM budget WHERE team=?", (team,)).fetchone()
                event(db, actor, "usage_read")
                return 200, dict(row)
            if path == "/job" and role == "member" and set(data) == {"job"}:
                row = db.execute("""SELECT id,skill,route,model,state,used,latency_ms FROM jobs
                                    WHERE id=? AND actor=?""", (data["job"], actor)).fetchone()
                if not row:
                    return denied("unavailable", 404)
                event(db, actor, "job_read", job=row["id"])
                return 200, dict(row)
            if path in ("/propose", "/inspect", "/approve", "/reject"):
                return self.review(db, user, path, data, denied)
            if path != "/run" or role != "member":
                return denied("forbidden")
            fields = set(data)
            common = {"nonce", "skill", "route"}
            if (fields not in (common | {"text"}, common | {"fixture"})
                    or not re.fullmatch("[a-zA-Z0-9_-]{1,64}", data["nonce"])):
                return denied("bad_request", 400)
            name, route, nonce = data["skill"], data["route"], data["nonce"]
            skill = self.skills.get(name)
            grant = db.execute("SELECT digest,grant_id FROM registry WHERE team=? AND skill=?",
                               (team, name)).fetchone()
            if (not skill or not grant or grant["digest"] != skill["digest"] or
                    route not in skill["routes"] or (team == "birch" and route == "review")):
                return denied("policy")
            fixture = data.get("fixture")
            text = data.get("text", PUBLIC.get(fixture))
            if not text or not text.strip() or len(text.encode()) > skill["max_bytes"]:
                return denied("invalid_input", 400)
            secret = db.execute("SELECT value FROM config WHERE key='mac'").fetchone()[0]
            fingerprint = hmac.digest(secret.encode(), encode(data).encode(), "sha256").hex()
            old = db.execute("SELECT * FROM jobs WHERE actor=? AND nonce=?", (actor, nonce)).fetchone()
            if old:
                if old["fingerprint"] != fingerprint:
                    return denied("nonce_conflict", 409)
                event(db, actor, "duplicate", job=old["id"])
                return 200, dict(job=old["id"], state=old["state"], duplicate=True, credits=old["used"])
            if route != "rule" and self.endpoints and route not in self.endpoints:
                return denied("route_offline", 503)
            if db.execute("SELECT 1 FROM jobs WHERE actor=? AND state='running'", (actor,)).fetchone():
                return denied("actor_busy", 429)
            reserve = RATES[route] * skill["max_tokens"]
            if not db.execute("""UPDATE budget SET held=held+?
                              WHERE team=? AND spent+held+?<=cap""", (reserve, team, reserve)).rowcount:
                return denied("budget", 429)
            job = secrets.token_hex(12)
            model = "match-id-v1" if route == "rule" else (
                self.endpoints[route][1] if self.endpoints else "fixture")
            grant_id = grant["grant_id"]
            db.execute("""INSERT INTO jobs(id,actor,team,nonce,fingerprint,skill,digest,grant_id,route,
                       model,fixture,state,reserved) VALUES(?,?,?,?,?,?,?,?,?,?,?,'running',?)""",
                       (job, actor, team, nonce, fingerprint, name, skill["digest"], grant_id, route,
                        model, fixture, reserve))
            event(db, actor, "reserve", job=job, skill=name, digest=skill["digest"], team=team,
                  grant_id=grant_id, route=route, model=model, credits=reserve, rate=RATES[route],
                  source="public_fixture" if fixture else "private")
        # Never keep a database lock while waiting for a worker.
        start = time.monotonic()
        used, answer, state, output_tokens = reserve, None, "uncertain", None
        if not self.slots[route].acquire(blocking=False):
            state, used = "busy", 0
        else:
            try:
                if route == "rule":
                    response = dict(answer=match_id(text), output_tokens=0, finish="stop")
                else:
                    response = self.runner(route, skill, text)
                count = response["output_tokens"]
                if type(count) is int and 0 <= count <= skill["max_tokens"]:
                    output_tokens = count
                    used = count * RATES[route]
                    state = "invalid_output"
                    if response["finish"] == "stop" and re.fullmatch(skill["output"], response["answer"]):
                        answer, state = response["answer"], "done"
            except Exception:
                # A lost reply may have consumed resources. Do not silently replay.
                state, used, output_tokens = "uncertain", reserve, None
            finally:
                self.slots[route].release()
        latency = round((time.monotonic() - start) * 1000)
        with writer(self.directory) as db:
            authorized = db.execute("""SELECT 1 FROM people,registry
                WHERE people.name=? AND people.team=? AND people.enabled=1 AND people.role='member'
                AND registry.team=people.team AND registry.skill=? AND registry.digest=?
                AND registry.grant_id=?""", (actor, team, name, skill["digest"], grant_id)).fetchone()
            if not authorized and state != "uncertain":
                answer, state = None, "revoked"
            if not db.execute("""UPDATE jobs SET used=?,state=?,latency_ms=?
                                 WHERE id=? AND state='running'""", (used, state, latency, job)).rowcount:
                raise RuntimeError("Job already settled")
            db.execute("UPDATE budget SET held=held-?,spent=spent+? WHERE team=?", (reserve, used, team))
            event(db, actor, state, job=job, credits=used, latency_ms=latency,
                  output_tokens=output_tokens, released=state == "done")
        if not authorized:
            return 403, {"error": "revoked"}
        code = {"done": 200, "busy": 429}.get(state, 502)
        return code, dict(job=job, state=state, answer=answer, credits=used, model=model)

    def review(self, db, user, path, data, denied):
        # The demonstration never contacts an external provider.
        expected = {"job", "digest"} if path in ("/approve", "/reject") else {"job"}
        if set(data) != expected:
            return denied("bad_request", 400)
        job, actor = data["job"], user["name"]
        row = db.execute("""SELECT j.* FROM jobs j JOIN people p ON j.actor=p.name
                            JOIN registry r ON j.team=r.team AND j.skill=r.skill AND j.digest=r.digest
                              AND j.grant_id=r.grant_id
                            WHERE j.id=? AND j.team=? AND j.state='done' AND p.enabled=1
                            AND j.team=p.team AND p.role='member'
                            AND j.fixture IS NOT NULL""", (job, user["team"])).fetchone()
        if not row:
            return denied("unavailable", 404)
        skill = self.skills.get(row["skill"])
        if (not skill or skill["digest"] != row["digest"] or not skill["external_review"]
                or row["fixture"] not in PUBLIC):
            return denied("policy")
        review = db.execute("SELECT * FROM reviews WHERE job=?", (job,)).fetchone()
        expires = review["expires"] if review else int(time.time()) + 300
        payload = encode(dict(provider="simulation", model="none", purpose="second_opinion",
                              task=row["skill"], ticket=PUBLIC[row["fixture"]], job=job,
                              project=row["team"], requester=row["actor"], expires=expires,
                              policy="public-demo-v1", skill_digest=row["digest"], max_credits=0))
        if path == "/propose":
            if actor != row["actor"] or user["role"] != "member":
                return denied("forbidden")
            if review:
                return denied("already_proposed", 409)
            if not db.execute("""SELECT 1 FROM people WHERE team=? AND role='reviewer'
                                 AND enabled=1 AND name!=?""", (row["team"], actor)).fetchone():
                return denied("no_reviewer")
            db.execute("INSERT INTO reviews VALUES(?,?,?,'pending',NULL)", (job, payload, expires))
            event(db, actor, "propose", job=job, digest=sha(payload), expires=expires)
            return 201, dict(state="pending", digest=sha(payload), expires=expires)
        if user["role"] != "reviewer" or actor == row["actor"]:
            return denied("forbidden")
        if not review or review["state"] != "pending" or review["payload"] != payload:
            return denied("not_pending", 409)
        if review["expires"] <= time.time():
            db.execute("UPDATE reviews SET state='expired' WHERE job=?", (job,))
            return denied("expired", 409)
        if path == "/inspect":
            event(db, actor, "inspect", job=job)
            return 200, dict(preview=json.loads(payload), digest=sha(payload), expires=review["expires"])
        if data["digest"] != sha(payload):
            return denied("changed", 409)
        state = "approved_simulation" if path == "/approve" else "rejected"
        db.execute("UPDATE reviews SET state=?,reviewer=? WHERE job=?", (state, actor, job))
        event(db, actor, state, job=job, digest=sha(payload), sent=False)
        return 200, dict(state=state, sent=False)


def serve(service, port):
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass  # No raw URLs, request headers or bodies in logs.

        def send_body(self, code, mime, payload):
            self.send_response(code)
            self.send_header("Content-Type", mime)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def do_GET(self):
            self.connection.settimeout(5)
            if self.path != "/metrics":
                return self.send_body(404, "text/plain", b"unavailable\n")
            auth = self.headers.get_all("Authorization", [])
            token = auth[0][7:] if len(auth) == 1 and auth[0].startswith("Bearer ") else ""
            try:
                code, result = service.scrape(token)
            except Exception:
                code, result = 503, "unavailable\n"
            self.send_body(code, "text/plain; version=0.0.4; charset=utf-8", result.encode())

        def do_POST(self):
            self.connection.settimeout(5)
            try:
                length = int(self.headers.get("Content-Length", "-1"))
                if (not 0 < length <= 8192 or "Transfer-Encoding" in self.headers
                        or any(len(self.headers.get_all(key, [])) > 1
                               for key in ("Authorization", "Content-Type", "Content-Length"))
                        or self.headers.get_content_type() != "application/json"):
                    raise ValueError()
                auth = self.headers.get("Authorization", "")
                token = auth[7:] if auth.startswith("Bearer ") else ""
                data = json.loads(self.rfile.read(length).decode("utf8"), object_pairs_hook=unique_fields)
                if any(0xd800 <= ord(c) <= 0xdfff for c in json.dumps(data, ensure_ascii=False)):
                    raise ValueError()
            except (ValueError, RecursionError, OSError):
                code, result = 400, {"error": "invalid_envelope"}
            else:
                try:
                    code, result = service.request(token, self.path, data)
                except Exception:
                    code, result = 503, {"error": "unavailable"}
            self.send_body(code, "application/json", encode(result).encode())

    return http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)


def demo():
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp) / "state"
        init(directory)
        service = Service(directory)

        def run(who, path, data, want):
            token = (directory / f"{who}.key").read_text()
            code, result = service.request(token, path, data)
            print(who, path, code, encode(result))
            if code != want:
                raise RuntimeError(result)
            return result

        sample = dict(nonce="demo1", skill="triage", route="quick", fixture="fan")
        job = run("alice", "/run", sample, 200)["job"]
        run("alice", "/run", sample, 200)
        run("cleo", "/job", {"job": job}, 404)
        run("alice", "/propose", {"job": job}, 201)
        proposal = run("dev", "/inspect", {"job": job}, 200)
        decision = dict(job=job, digest=proposal["digest"])
        run("alice", "/approve", decision, 403)
        run("dev", "/approve", decision, 200)
        run("alice", "/usage", {}, 200)
        run("eve", "/metrics", {}, 200)
        copy = Path(tmp) / "copy.db"
        checkpoint = backup(directory, copy)
        print("Verified snapshot", verify_backup(copy, checkpoint))
        print("Restored offline", restore(Path(tmp) / "fresh", copy, checkpoint, ["ben"]))


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("demo", "init", "serve", "revoke", "backup", "verify",
                                            "restore", "recover", "reconcile", "catalog", "grant", "withdraw"))
    parser.add_argument("--state", type=Path, default=Path.home() / ".cluster-lab")
    parser.add_argument("--snapshot", type=Path)
    parser.add_argument("--anchor")
    parser.add_argument("--revocations", type=Path, help="JSON array of revoked accounts for restore")
    parser.add_argument("--job")
    parser.add_argument("--used", type=int, help="Verified final credit amount for reconciliation")
    parser.add_argument("--reference", help="Opaque receipt or incident ID")
    parser.add_argument("--user", choices=(*PEOPLE, "metrics"))
    parser.add_argument("--project", choices=tuple(STARTER))
    parser.add_argument("--skill")
    parser.add_argument("--digest", help="Exact installed or registered skill digest")
    parser.add_argument("--port", type=int, default=8765)
    for route in ("quick", "review"):
        parser.add_argument("--" + route, metavar="PORT/ALIAS")
    args = parser.parse_args()
    if args.command == "demo":
        demo()
    elif args.command == "init":
        init(args.state)
        print("Keep this directory private.", args.state)
    elif args.command == "catalog":
        print(json.dumps(inventory(args.state), indent=2))
    elif args.command in ("grant", "withdraw"):
        if not args.project or not args.skill or not args.digest:
            parser.error("--project, --skill and --digest required")
        try:
            release(args.state, args.command, args.project, args.skill, args.digest)
        except ValueError as exc:
            parser.error(str(exc))
        print("Recorded", args.command, args.project, args.skill, args.digest)
    elif args.command == "revoke":
        if not args.user:
            parser.error("--user required")
        with writer(args.state) as db:
            if args.user == "metrics":
                db.execute("DELETE FROM config WHERE key='metrics'")
            else:
                db.execute("UPDATE people SET enabled=0 WHERE name=?", (args.user,))
            event(db, "operator", "revoke", account=args.user)
    elif args.command == "recover":
        recover(args.state)
    elif args.command == "reconcile":
        if not args.job or args.used is None or not args.reference:
            parser.error("--job, --used and --reference required")
        print("Credits released", reconcile(args.state, args.job, args.used, args.reference))
    elif args.command in ("backup", "verify", "restore"):
        if not args.snapshot:
            parser.error("--snapshot required")
        if args.command == "backup":
            print(backup(args.state, args.snapshot))
        elif not args.anchor or not args.snapshot.is_file():
            parser.error("--anchor and existing snapshot required")
        elif args.command == "restore":
            if not args.revocations:
                parser.error("--revocations required")
            revoked = json.loads(args.revocations.read_text(encoding="utf8"))
            print("Restored offline. New audit head", restore(args.state, args.snapshot, args.anchor, revoked))
        else:
            print("Verified", verify_backup(args.snapshot, args.anchor))
    elif args.command == "serve":
        endpoints = {}
        for route in ("quick", "review"):
            value = getattr(args, route)
            if value:
                port, alias = value.split("/", 1)
                if not 1 <= int(port) <= 65535 or not re.fullmatch(r"[\w./-]{1,120}", alias):
                    parser.error("Use PORT/ALIAS")
                endpoints[route] = (int(port), alias)
        with writer(args.state) as db:
            event(db, "operator", "start", models=endpoints or "fixture")
        with serve(Service(args.state, endpoints), args.port) as server:
            print("Loopback only", server.server_address, endpoints or "fixture", flush=True)
            server.serve_forever()


if __name__ == "__main__":
    main()
