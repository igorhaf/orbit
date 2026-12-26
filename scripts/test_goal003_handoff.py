import copy
import unittest
from unittest.mock import patch

import goal003_handoff as report


class HandoffTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.state = report.ledger.inventory()

    def test_missing_and_external(self):
        for name in ("Data Doc/Backup de Documentos/ausente.json", "/page.tsx", "scripts/../../fora.md"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                report.receipt_paths(dict(files=[name], report="", evidence=[], tests=[], verification=[], blockers=[]))

    def test_full_reference(self):
        for goal, expected in (("P15", "Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P03_CHECKPOINT.json"),
                               ("G04", "workspace/app/apps/web/app/board/[id]/page.tsx")):
            cp = report.ledger.read(report.DIR / f"{goal}_CHECKPOINT.json")
            self.assertIn(expected, report.receipt_paths(cp))

    def test_unaccepted_criterion(self):
        state = copy.deepcopy(self.state)
        state["progress"]["matrixAccepted"] -= 1
        with self.assertRaisesRegex(ValueError, "Regressão"):
            report.verify_sources(state)

    def test_broken_link(self):
        with self.assertRaises(ValueError):
            report.validate_links(report.ledger.TARGET, "[teste](inexistente.md)")

    def test_invalid_review_hash(self):
        with patch.object(report.ledger, "sha", return_value="invalid"):
            with self.assertRaises(ValueError):
                report.verify_sources(self.state)


if __name__ == "__main__":
    unittest.main()
