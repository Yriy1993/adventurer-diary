"""Static demo boundary fixture is reproducibly generated from the 05F route."""
import json
import unittest
from generate_financial_ui_fixtures import build,OUT
from financial_guard import QUOTA_UNITS

class FixtureTests(unittest.TestCase):
    def test_exact_reproducibility_and_role_privacy(self):
        actual=build();pinned=json.loads(OUT.read_text())
        self.assertEqual(pinned,actual)
        for f in actual["cases"].values():
            self.assertEqual(set(f["player"]),{"contractVersion","kind","mode","paused","reason"})
            self.assertEqual(f["gm"]["view"]["productionEnabled"],False)
            self.assertNotIn("account-a",json.dumps(f))
            self.assertNotIn("gameJwt",json.dumps(f))
    def test_explicit_stop_recovery_quota_and_unknown_quality(self):
        c=json.loads(OUT.read_text())["cases"]
        normal=c["normal"]["gm"]["view"]
        self.assertEqual(set(normal["quotaReference"]),set(QUOTA_UNITS))
        self.assertIsNone(normal["providerBilled"]["watermark"])
        self.assertIsNone(normal["providerBilled"]["money"]["forecast"]["value"])
        self.assertIsNone(normal["providerBilled"]["money"]["grantRemaining"]["value"])
        self.assertIsNone(normal["providerBilled"]["matchedBilled"]["ydbRU"]["value"])
        self.assertIsNone(normal["exactCombinedTotal"]["value"])
        self.assertEqual(c["stale"]["gm"]["view"]["critical"],"local_counters_stale")
        self.assertFalse(c["lost"]["gm"]["view"]["canResume"])
        self.assertTrue(c["recovered"]["gm"]["view"]["canResume"])
        self.assertTrue(c["recovered"]["gm"]["view"]["paused"])
        self.assertEqual(c["permanent"]["gm"]["view"]["recoveryRemaining"],0)
