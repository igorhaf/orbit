"""Contratos de consistência de G33 com recibos sintéticos em memória."""
import hashlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))
import regression_matrix as matrix


class RegressionCutTest(unittest.TestCase):
    def setUp(self):
        self.contract = patch.dict(matrix.roadmap.G["G33"], tests=["R21", "T37"])
        self.contract.start()
        self.addCleanup(self.contract.stop)
        self.cut = {
            "sources": {"P15": {"receipt": "P15_CHECKPOINT.json", "sha256": "a" * 64}},
            "criteria": {"R21": [{"owner": "P15", "status": "blocked"}], "T37": []},
        }
        self.tests = [{"id": "R21", "status": "blocked"}, {"id": "T37", "status": "pass"}]
        self.inputs = {"P15_CHECKPOINT.json": "a" * 64}
        self.receipt = {
            "goal": "G33", "result": "parcial", "inventory": self.cut, "inputs": self.inputs,
            "checks": {row["id"]: row for row in self.tests},
            "criteriaIndex": {"count": 2, "passed": 1, "blocked": ["R21"]},
        }
        self.checkpoint = {
            "goal": "G33", "status": "parcial", "tests": self.tests, "reused_from": [],
            "input_fingerprint": hashlib.sha256(json.dumps(self.inputs, sort_keys=True).encode()).hexdigest(),
        }

    def verify(self):
        return matrix.verify_cut(self.cut, self.receipt, self.checkpoint)

    def test_consistent_partial_keeps_origin_blocker_and_runner_criterion(self):
        result = self.verify()
        self.assertEqual((result["passed"], result["blocked"], result["status"]), (1, ["R21"], "parcial"))

    def test_stale_owner_hash_requires_review_even_with_same_status(self):
        changed = dict(self.cut, sources={"P15": {**self.cut["sources"]["P15"], "sha256": "b" * 64}})
        with self.assertRaisesRegex(ValueError, "P15"):
            matrix.verify_cut(changed, self.receipt, self.checkpoint)

    def test_partial_owner_cannot_be_promoted_by_the_aggregator(self):
        self.tests[0]["status"] = "pass"
        with self.assertRaisesRegex(ValueError, "R21"):
            self.verify()

    def test_runner_exception_does_not_cover_an_unassigned_criterion(self):
        self.cut["criteria"]["R21"].clear()
        with self.assertRaisesRegex(ValueError, "R21"):
            self.verify()

    def test_duplicate_and_absent_tests_are_rejected(self):
        self.tests[1] = self.tests[0]
        with self.assertRaises(ValueError):
            self.verify()

    def test_aggregate_and_signature_must_match(self):
        self.receipt["criteriaIndex"]["blocked"] = []
        with self.assertRaisesRegex(ValueError, "Contagem"):
            self.verify()
        self.receipt["criteriaIndex"]["blocked"] = ["R21"]
        self.checkpoint["input_fingerprint"] = "f" * 64
        with self.assertRaisesRegex(ValueError, "Assinatura"):
            self.verify()

    def test_references_cannot_be_dropped_or_escape_root(self):
        self.inputs.clear()
        with self.assertRaisesRegex(ValueError, "origem"):
            self.verify()
        with self.assertRaises(ValueError):
            matrix.inspect_inputs({"inputs": {"../outside": "a" * 64}}, {})


if __name__ == "__main__":
    unittest.main()
