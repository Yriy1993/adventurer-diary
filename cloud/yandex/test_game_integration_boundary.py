"""07A boundary evidence via existing 05F admission and compact SQLite.
These tests prove what is not supported, not successful game synchronization.
No provider calls, quota policy changes, or new public routes.
"""
import unittest
from test_financial_admission import Harness
from financial_admission import production_dispatch


class GameIntegrationBoundary(unittest.TestCase):
    def test_three_distinct_sessions_and_bounded_admission(self):
        h = Harness(self)
        h.enable()
        p1, _ = h.player()
        p2, _ = h.player()
        self.assertNotEqual(p1["scope"]["actorId"], p2["scope"]["actorId"])
        h.advance(10)
        status, state = h.read(h.master)
        self.assertEqual(status, 200)
        self.assertEqual(state["state"]["counter"], 0)
        self.assertNotIn("party", state["state"])
        self.assertNotIn("hero", state["state"])
        self.assertNotIn("battle", state["state"])
        # The unchanged conservative guard can reject further reads; never
        # disable it so an integration test appears to succeed.
        status, state = h.read(p1)
        self.assertEqual((status, state), (429, {"error": "quota"}))
        self.assertEqual(production_dispatch(h.event("read", {}, h.master["gameJwt"]))["statusCode"], 503)

    def test_actual_game_operation_kinds_are_not_admitted(self):
        for kind, player in (("game.snapshot", False), ("game.intent", True)):
            with self.subTest(kind=kind):
                h = Harness(self)
                h.enable()
                c = h.player()[0] if player else h.master
                op = {**h.op(c), "kind": kind, "payload": {"fixture": True}}
                status, result = h.call("submit", c, payload=op)
                self.assertEqual((status, result), (400, {"error": "invalid"}))
                h.restart()
                status, state = h.read(c)
                self.assertEqual(status, 200)
                self.assertEqual(state["revision"], 0)
                self.assertEqual(state["state"]["counter"], 0)
                if player:
                    self.assertEqual(state["state"], {"counter": 0})


if __name__ == "__main__":
    unittest.main()
