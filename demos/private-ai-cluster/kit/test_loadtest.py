import json
import threading
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import loadtest


class LoadTest(unittest.TestCase):
    def test_schedule(self):
        result = list(loadtest.schedule([1, 4, 8], 3, 24))
        self.assertEqual([b[1] for b in result], [1, 4, 8, 4, 8, 1, 8, 1, 4])
        for start in (0, 3, 6):
            order = result[start][2]
            self.assertEqual(sorted(order), list(range(24)))
            self.assertEqual([b[2] for b in result[start:start+3]], [order] * 3)
        self.assertNotEqual(result[0][2], result[3][2])

    def test_rates_distinguish_format_accuracy_and_transport(self):
        blocks = [
            dict(elapsed_ns=2_000_000_000, rows=[
                dict(skill="triage", valid=True, correct=False, first_ms=6, total_ms=10),
                dict(skill="triage", valid=True, correct=True, first_ms=1, total_ms=4)]),
            dict(elapsed_ns=1_000_000_000, rows=[
                dict(skill="triage", valid=False, correct=False, first_ms=2, total_ms=11),
                dict(skill="triage", valid=False, correct=False, error="TimeoutError")])]
        r = loadtest.summary(blocks)
        self.assertEqual([r["attempts"], r["valid"], r["correct"], r["errors"]], [4, 2, 1, 1])
        self.assertEqual([r["completed_per_min"], r["correct_per_min"]], [60, 20])
        self.assertEqual([r["p95_first_ms"], r["p99_total_ms"]], [6, 11])

    def test_local_concurrency_and_timeouts(self):
        args = SimpleNamespace(levels=[2], rounds=1, model="test", revision="test-revision",
                               port=8765, platform="test", timeout=5)
        pair = threading.Barrier(2, timeout=5)

        def responder(*args, **kwargs):
            # A serial loop would time out at this barrier.
            if pair.wait():
                raise TimeoutError()
            return dict(finish="stop", first_ms=1, total_ms=2, answer="ACCESS")

        with patch("loadtest.infer") as warmup, patch("benchmark.infer", side_effect=responder):
            report = json.loads(json.dumps(loadtest.run(args)))
        warmup.assert_called_once()
        self.assertEqual(len(report["blocks"][0]["rows"]), 24)
        self.assertEqual(report["measurements"]["2"]["errors"], 12)
        self.assertEqual(report["measurements"]["2"]["p95_total_ms"], 2)
