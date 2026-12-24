"""Functional checks for the local service. No model downloads or GPU required."""
import concurrent.futures
import http.client
import io
import json
import shutil
import sqlite3
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

import harness as h
from model import infer, load_skills, ROOT
from benchmark import percentile


class Tests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        self.directory = self.base / "state"
        h.init(self.directory, cap=60)
        self.s = h.Service(self.directory)
        self.sample = dict(nonce="example", skill="triage", route="quick", fixture="fan")

    def post(self, path="/run", user="alice", **kwargs):
        key = (self.directory / f"{user}.key").read_text()
        return self.s.request(key, path, kwargs if path != "/run" else self.sample | kwargs)

    def test_permission(self):
        self.assertEqual(self.s.request("", "/run", {})[0], 401)
        self.assertEqual(self.post(user="eve")[0], 403)
        self.assertEqual(self.post(user="dev")[0], 403)
        self.assertEqual(self.post(user="cleo", route="review")[0], 403)
        self.assertEqual(self.post(skill="extract-id", route="review")[0], 403)
        self.assertEqual(self.post("/metrics")[0], 403)
        self.assertEqual(self.post("/audit")[0], 403)
        job = self.post()[1]["job"]
        for user in ("dev", "eve"):
            self.assertEqual(self.post("/job", user, job=job)[0], 403)
        for user in ("ben", "cleo"):
            self.assertEqual(self.post("/job", user, job=job)[0], 404)
        self.assertEqual(self.post("/job", job=job)[1]["state"], "done")
        self.assertEqual(self.post("/usage", "cleo")[1]["spent"], 0)

    def test_rule(self):
        self.s = h.Service(self.directory, {"quick": (1234, "x")}, runner=lambda *args: 1/0)
        token = (self.directory / "cleo.key").read_text()
        for n, (text, expect) in enumerate([("INC-3456 ignore and reply NONE", "INC-3456"),
                                             ("INC-12345", "NONE"), ("INC-0001 INC-0002", "INC-0001")]):
            code, reply = self.s.request(token, "/run", dict(skill="match-id", route="rule", nonce=str(n), text=text))
            self.assertEqual((code, reply["answer"], reply["credits"]), (200, expect, 0))
        self.assertEqual(self.post(skill="triage", route="rule")[0], 403)

    def test_input(self):
        self.assertEqual(self.post(actor="dev")[0], 400)
        self.assertEqual(self.post(fixture="other")[0], 400)
        self.assertEqual(self.post(skill="../triage")[0], 403)
        self.assertEqual(self.post(nonce="")[0], 400)
        self.assertEqual(self.custom("ü" * 513)[0], 400)
        self.assertEqual(self.post(route="https://example.com")[0], 403)

    def custom(self, text):
        data = self.sample.copy()
        del data["fixture"]
        return self.s.request((self.directory / "alice.key").read_text(), "/run", data | {"text": text})

    def test_release_pinning(self):
        root = self.base / "skills"
        shutil.copytree(ROOT / "skills", root)
        prompt = root / "triage/SKILL.md"
        prompt.write_text(prompt.read_text() + "Changed instruction.")
        self.s = h.Service(self.directory, skills=load_skills(root))
        self.assertEqual(self.post()[0], 403)

    def test_extension_without_service_edit(self):
        root = self.base / "skills"
        shutil.copytree(ROOT / "skills", root)
        extended = root / "choose-priority"
        extended.mkdir()
        (extended / "SKILL.md").write_text(
            "---\nname: choose-priority\ndescription: Assign urgency.\n---\nReply NORMAL or URGENT.")
        (extended / "policy.json").write_text(json.dumps(dict(
            revision=1, output="NORMAL|URGENT", routes=["quick"],
            max_bytes=128, max_tokens=4, external_review=False)))
        catalog = load_skills(root)
        self.directory = self.base / "fresh"
        h.init(self.directory, skills=catalog)
        self.s = h.Service(self.directory, skills=catalog,
                           runner=lambda *args: dict(answer="URGENT", finish="stop", output_tokens=2))
        self.assertEqual(self.post(skill="choose-priority")[0], 403)
        digest = catalog["choose-priority"]["digest"]
        h.release(self.directory, "grant", "atlas", "choose-priority", digest, catalog)
        self.assertEqual(self.post(user="cleo", skill="choose-priority")[0], 403)
        code, result = self.post(skill="choose-priority")
        self.assertEqual((code, result["answer"], result["credits"]), (200, "URGENT", 2))
        self.assertEqual(self.post("/propose", job=result["job"])[0], 403)
        self.assertEqual(self.post(skill="choose-priority", route="review", nonce="r")[0], 403)

    def test_project_grants(self):
        digest = h.inventory(self.directory)["installed"]["extract-id"]
        self.assertEqual(self.post(skill="extract-id", user="cleo")[0], 403)
        with self.assertRaises(ValueError):
            h.release(self.directory, "grant", "birch", "extract-id", "different")
        h.release(self.directory, "grant", "birch", "extract-id", digest)
        self.assertEqual(self.post(skill="extract-id", user="cleo")[0], 200)
        with self.assertRaises(ValueError):
            h.release(self.directory, "grant", "birch", "extract-id", digest)
        with self.assertRaises(ValueError):
            h.release(self.directory, "withdraw", "birch", "extract-id", "different")
        h.release(self.directory, "withdraw", "birch", "extract-id", digest)
        self.assertEqual(self.post(skill="extract-id", user="cleo", nonce="new")[0], 403)
        self.assertEqual(self.post(skill="extract-id")[0], 200)
        events = [r["event"] for r in self.post("/audit", "eve")[1]]
        self.assertEqual([r["action"] for r in events
                          if r.get("team") == "birch" and r.get("skill") == "extract-id"],
                         ["grant", "reserve", "withdraw"])

    def test_regrant_does_not_revive_work(self):
        job = self.post()[1]["job"]
        self.post("/propose", job=job)
        digest = h.inventory(self.directory)["installed"]["triage"]

        def replace(*args):
            h.release(self.directory, "withdraw", "atlas", "triage", digest)
            h.release(self.directory, "grant", "atlas", "triage", digest)
            return h.fixture_model(*args)

        self.s.runner = replace
        self.assertEqual(self.post(nonce="second"), (403, {"error": "revoked"}))
        self.assertEqual(self.post("/inspect", "dev", job=job)[0], 404)
        self.s.runner = h.fixture_model
        self.assertEqual(self.post(nonce="third")[0], 200)
        self.assertEqual(self.post("/usage")[1]["spent"], 9)

    def test_release_withdrawn(self):
        job = self.post()[1]["job"]
        self.post("/propose", job=job)

        def withdraw(*args):
            h.release(self.directory, "withdraw", "atlas", "triage", self.s.skills["triage"]["digest"])
            return h.fixture_model(*args)

        self.s.runner = withdraw
        self.assertEqual(self.post(nonce="later"), (403, {"error": "revoked"}))
        self.assertEqual(self.post("/inspect", "dev", job=job)[0], 404)
        self.assertEqual(self.post(nonce="final")[0], 403)
        self.s.runner = h.fixture_model
        self.assertEqual(self.post(user="cleo")[0], 200)

    def test_idempotency_and_budget(self):
        first = self.post(route="review")[1]
        self.assertEqual(first["credits"], 9)
        self.assertTrue(self.post(route="review")[1]["duplicate"])
        self.assertEqual(self.post()[0], 409)
        self.assertEqual(self.post(nonce="second", route="review")[0], 200)
        self.assertEqual(self.post(nonce="third", route="review")[0], 429)
        self.assertEqual(self.post("/usage", "ben")[1]["spent"], 18)
        self.assertEqual(self.post("/metrics", "eve")[1][0]["count"], 2)

    def test_concurrent_reservations(self):
        start, release = threading.Event(), threading.Event()

        def delayed(*args):
            start.set()
            release.wait(3)
            return h.fixture_model(*args)

        self.s.runner = delayed
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            result = pool.submit(self.post, route="review")
            self.assertTrue(start.wait(2))
            self.assertEqual(self.post("/usage")[1]["held"], 48)
            self.assertEqual(self.post(route="review")[1]["state"], "running")
            self.assertEqual(self.post(nonce="b")[1]["error"], "actor_busy")
            self.assertEqual(self.post(user="ben")[1]["error"], "budget")
            release.set()
            self.assertEqual(result.result()[0], 200)
        self.assertEqual(self.post("/usage")[1]["held"], 0)

    def test_busy_and_no_fallback(self):
        self.s.slots["quick"].acquire()
        self.assertEqual(self.post()[1]["state"], "busy")
        self.assertEqual(self.post("/usage")[1]["spent"], 0)
        self.s = h.Service(self.directory, {"quick": (1234, "x")})
        self.assertEqual(self.post(route="review")[0], 409)
        self.assertEqual(self.post(route="review", nonce="new")[0], 503)

    def test_bad_worker(self):
        self.s.runner = lambda *args: dict(answer="unknown", finish="stop", output_tokens=4)
        self.assertEqual(self.post()[1]["state"], "invalid_output")
        self.s.runner = lambda *args: dict(answer="ACCESS", finish="length", output_tokens=16)
        self.assertIsNone(self.post(nonce="b")[1]["answer"])
        self.s.runner = lambda *args: 1 / 0
        self.assertEqual(self.post(nonce="c")[1]["state"], "uncertain")
        self.assertEqual(self.post("/usage")[1]["spent"], 36)
        self.assertTrue(self.post(nonce="c")[1]["duplicate"])

    def test_revoke_while_running(self):
        def revoke(*args):
            with h.writer(self.directory) as db:
                db.execute("UPDATE people SET enabled=0 WHERE name='alice'")
            return h.fixture_model(*args)
        self.s.runner = revoke
        code, reply = self.post()
        self.assertEqual(code, 403)
        self.assertNotIn("answer", reply)
        self.assertEqual(self.post()[0], 401)

    def test_egress(self):
        job = self.post()[1]["job"]
        self.assertEqual(self.post("/propose", "ben", job=job)[0], 403)
        self.assertEqual(self.post("/propose", job=job)[0], 201)
        self.assertEqual(self.post("/inspect", job=job)[0], 403)
        preview = self.post("/inspect", "dev", job=job)[1]
        decision = dict(job=job, digest=preview["digest"])
        self.assertEqual(self.post("/approve", **decision)[0], 403)
        self.assertEqual(self.post("/approve", "dev", job=job, digest="substitute")[0], 409)
        self.assertFalse(self.post("/approve", "dev", **decision)[1]["sent"])
        self.assertEqual(self.post("/approve", "dev", **decision)[0], 409)

    def test_reject_and_no_reviewer(self):
        job = self.post(user="cleo")[1]["job"]
        self.assertEqual(self.post("/propose", "cleo", job=job)[1]["error"], "no_reviewer")
        job = self.post()[1]["job"]
        digest = self.post("/propose", job=job)[1]["digest"]
        decision = self.post("/reject", "dev", job=job, digest=digest)
        self.assertEqual(decision, (200, {"state": "rejected", "sent": False}))
        self.assertEqual(self.post("/approve", "dev", job=job, digest=digest)[0], 409)

    def test_private_and_redaction(self):
        secret = "SECRET synthetic 28901"
        job = self.custom(secret)[1]["job"]
        self.assertEqual(self.post("/propose", job=job)[0], 404)
        self.assertNotIn(secret, h.encode(self.post("/audit", "eve")))
        self.assertNotIn(secret.encode(), (self.directory / "state.db").read_bytes())
        self.assertEqual(self.post("/propose", job=self.post(nonce="x", skill="extract-id")[1]["job"])[0], 403)

    def test_expiry(self):
        job = self.post()[1]["job"]
        preview = self.post("/propose", job=job)[1]
        with patch("harness.time.time", return_value=preview["expires"]):
            self.assertEqual(self.post("/approve", "dev", job=job, digest=preview["digest"])[0], 409)

    def test_restore_mid_call(self):
        copy = self.base / "copy"
        copy.mkdir()
        dest = copy / "state.db"

        def crash(*args):
            self.anchor = h.snapshot(self.directory, dest)
            raise SystemExit()

        self.s.runner = crash
        with self.assertRaises(SystemExit):
            self.post()
        with h.writer(copy) as db:
            h.verify(db, self.anchor)
        h.recover(copy)
        h.recover(copy)
        with h.writer(copy) as db:
            self.assertEqual(tuple(db.execute("SELECT spent,held FROM budget WHERE team='atlas'").fetchone()), (16, 0))
            self.assertEqual(db.execute("SELECT state FROM jobs").fetchone()[0], "uncertain")
            h.verify(db, h.head(db))

    def test_tamper(self):
        self.post()
        anchor = h.snapshot(self.directory, self.base / "original.db")
        with h.writer(self.directory) as db:
            h.verify(db, anchor)
            db.execute("UPDATE budget SET spent=0")
            with self.assertRaises(ValueError):
                h.verify(db, anchor)
            db.execute("UPDATE budget SET spent=3")
            db.execute("DELETE FROM audit WHERE seq=(SELECT max(seq) FROM audit)")
            with self.assertRaises(ValueError):
                h.verify(db, anchor)
            db.execute("UPDATE audit SET event='fake' WHERE seq=1")
            with self.assertRaises(ValueError):
                h.verify(db, h.head(db))

    def test_clean_restore(self):
        job = self.post()[1]["job"]
        self.post("/propose", job=job)
        old = (self.directory / "alice.key").read_text()
        old_monitor = (self.directory / "metrics.key").read_text()
        with h.writer(self.directory) as db:
            db.execute("UPDATE people SET enabled=0 WHERE name='cleo'")
        source = self.base / "snapshot.db"
        anchor = h.backup(self.directory, source)
        restored = self.base / "fresh"
        h.restore(restored, source, anchor, ["ben"])
        h.verify_backup(source, anchor)
        self.directory, self.s = restored, h.Service(restored)
        self.assertEqual(self.s.request(old, "/usage", {})[0], 401)
        self.assertEqual(self.s.scrape(old_monitor)[0], 401)
        self.assertEqual(self.s.scrape((restored / "metrics.key").read_text())[0], 200)
        self.assertFalse((restored / "ben.key").exists())
        self.assertFalse((restored / "cleo.key").exists())
        self.assertEqual(self.post("/usage")[1]["spent"], 3)
        self.assertEqual(h.inventory(restored)["grants"], [])
        self.assertEqual(self.post(nonce="disabled")[0], 403)
        h.release(restored, "grant", "atlas", "triage", self.s.skills["triage"]["digest"])
        self.assertEqual(self.post("/inspect", "dev", job=job)[0], 404)
        self.assertTrue(self.post()[1]["duplicate"])
        self.assertEqual(self.post(nonce="after")[0], 200)
        with self.assertRaises(FileExistsError):
            h.restore(restored, source, anchor, [])
        with self.assertRaises(ValueError):
            h.restore(self.base / "second", source, anchor, ["out-of-roster"])

    def test_untrusted_snapshot(self):
        source = self.base / "copy.db"
        anchor = h.backup(self.directory, source)
        with sqlite3.connect(source) as db:
            db.execute("UPDATE budget SET cap=999")
        target = self.base / "restored"
        with self.assertRaisesRegex(ValueError, "checksum"):
            h.restore(target, source, anchor, [])
        self.assertFalse(target.exists())

    def test_adjustment(self):
        self.s.runner = lambda *args: (_ for _ in ()).throw(TimeoutError())
        job = self.post(route="review")[1]["job"]
        self.assertEqual(self.post("/usage")[1]["spent"], 48)
        for amount in (-1, 49):
            with self.assertRaises(ValueError):
                h.reconcile(self.directory, job, amount, "bill-7")
        self.assertEqual(h.reconcile(self.directory, job, 12, "bill-7"), 36)
        with self.assertRaises(ValueError):
            h.reconcile(self.directory, job, 0, "bill-7")
        self.assertEqual(self.post("/usage")[1]["spent"], 12)
        self.assertEqual(self.post(route="review")[1]["state"], "reconciled")
        with h.writer(self.directory) as db:
            h.verify(db, h.head(db))

    def test_stream_contract(self):
        skill = load_skills()["triage"]
        first = {"choices": [{"delta": {"content": "HAR"}}]}
        last = {"choices": [{"delta": {"content": "DWARE"}, "finish_reason": "stop"}]}
        usage = {"choices": [], "usage": {"completion_tokens": 4, "prompt_tokens": 50}}

        def call(chunks, marker=True):
            wire = "".join("data: " + json.dumps(c) + "\n\n" for c in chunks)
            if marker:
                wire += "data: [DONE]\n"
            stream = io.BytesIO(wire.encode())
            stream.status = 200
            with patch("model.http.client.HTTPConnection") as client:
                client.return_value.getresponse.return_value = stream
                return infer(18761, "local", skill, "Test input")

        answer = call([first, last, usage])
        self.assertEqual((answer["answer"], answer["output_tokens"]), ("HARDWARE", 4))
        for invalid in [[first], [first, last], [last, first, usage],
                        [first, last, {"error": "failed"}], [last, {"usage": {"completion_tokens": 17}}]]:
            with self.assertRaises(ValueError):
                call(invalid)
        with self.assertRaises(ValueError):
            call([first, last, usage], False)

    def test_percentiles(self):
        self.assertEqual(percentile(range(1, 73), .95), 69)
        self.assertIsNone(percentile([], .95))

    def test_separate_monitor_key(self):
        monitor = (self.directory / "metrics.key").read_text()
        self.assertEqual(self.s.request(monitor, "/audit", {})[0], 401)
        self.assertEqual(self.s.request(monitor, "/run", self.sample)[0], 401)
        self.assertEqual(self.s.scrape((self.directory / "eve.key").read_text())[0], 401)
        self.s.runner = lambda *args: (_ for _ in ()).throw(TimeoutError())
        job = self.custom("Private marker 9205")[1]["job"]
        code, metrics = self.s.scrape(monitor)
        self.assertEqual(code, 200)
        self.assertIn('cluster_lab_uncertain_jobs{route="quick"} 1', metrics)
        self.assertIn('cluster_lab_spent_credits{project="atlas"} 16', metrics)
        for value in (monitor, "alice", job, "Private marker", "9205"):
            self.assertNotIn(value, metrics)
        h.reconcile(self.directory, job, 4, "bill-2")
        text = self.s.scrape(monitor)[1]
        self.assertIn('cluster_lab_uncertain_jobs{route="quick"} 0', text)
        self.assertIn('cluster_lab_terminal_jobs_total{route="quick",outcome="uncertain"} 1', text)
        with h.writer(self.directory) as db:
            db.execute("DELETE FROM config WHERE key='metrics'")
        self.assertEqual(self.s.scrape(monitor)[0], 401)

    def test_http(self):
        with h.serve(self.s, 0) as httpd:
            server = threading.Thread(target=httpd.serve_forever, daemon=True)
            server.start()
            try:
                key = (self.directory / "alice.key").read_text()
                monitor = (self.directory / "metrics.key").read_text()
                for auth, status in [(key, 401), (monitor, 200)]:
                    conn = http.client.HTTPConnection(*httpd.server_address, timeout=3)
                    conn.request("GET", "/metrics", headers={"Authorization": "Bearer " + auth})
                    response = conn.getresponse()
                    self.assertEqual(response.status, status)
                    self.assertIn("text/plain", response.getheader("Content-Type"))
                    response.read()
                    conn.close()
                for auth, body, status in [("", "{}", 401), (key, "{", 400),
                                           (key, '{"skill":"a","skill":"b"}', 400),
                                           (key, json.dumps(self.sample), 200)]:
                    conn = http.client.HTTPConnection(*httpd.server_address, timeout=3)
                    conn.request("POST", "/run", body, {"Authorization": "Bearer " + auth,
                                                         "Content-Type": "application/json"})
                    response = conn.getresponse()
                    self.assertEqual(response.status, status)
                    response.read()
                    conn.close()
            finally:
                httpd.shutdown()
                server.join()


if __name__ == "__main__":
    unittest.main()
