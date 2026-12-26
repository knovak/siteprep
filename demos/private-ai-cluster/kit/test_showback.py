"""Reconcile the published example and reject ambiguous input."""
import json
import unittest
from pathlib import Path

from showback import statement, unique


class AllocationTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(Path(__file__).with_name("example-usage.json").read_text())

    def test_guide(self):
        bill = statement(self.data)
        self.assertEqual(bill["total_cents"], 474059)
        self.assertEqual(bill["occupied_gpu_seconds"], 3495240)
        self.assertEqual([r["total_cents"] for r in bill["projects"]], [288635, 185424])
        self.assertEqual([r["gpu_hours"] for r in bill["projects"]], [582.54, 388.36])

    def test_empty_month(self):
        bill = statement(self.data | {"intervals": []})
        self.assertEqual(bill["platform_cents"], 456059)
        self.assertEqual([r["local_cents"] for r in bill["projects"]], [0, 0])

    def test_one_second_one_cent(self):
        period = self.data["intervals"][0]
        period.update(end=1, weights={"atlas": 1, "birch": 1})
        bill = statement(self.data | {"intervals": [period], "local_cents": 1})
        self.assertEqual([r["gpu_seconds"] for r in bill["projects"]], ["1/2", "1/2"])
        self.assertEqual([r["local_cents"] for r in bill["projects"]], [1, 0])

    def test_bad_records(self):
        with self.assertRaises(ValueError):
            unique([("atlas", 1), ("atlas", 2)])
        for field in ("intervals", "provider_receipts"):
            with self.assertRaises(ValueError):
                statement(self.data | {field: self.data[field] * 2})
        for change in ({"device": "x"}, {"end": -1}, {"weights": {"atlas": 0}}, {"weights": {"other": 2}}):
            with self.assertRaises(ValueError):
                statement(self.data | {"intervals": [self.data["intervals"][0] | change]})


if __name__ == "__main__":
    unittest.main()
