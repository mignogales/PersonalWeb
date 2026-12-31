import os
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import gym_summary as gym


class SummaryTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.csv = Path(folder.name) / "affluenza.csv"
        self.csv.write_text("checked_at_utc,status,visual_fill_estimate_pct\n2026-09-30T12:00:00Z,ok,25\n")
        for p in (patch.object(gym, "CSV_PATH", self.csv), patch.object(gym, "_cached", None),
                  patch.dict(os.environ, AFFLUENZA_FORECAST=str(self.csv.with_suffix(".json")))):
            p.start()
            self.addCleanup(p.stop)

    def test_reads_changes_and_rollover(self):
        with patch.object(gym, "datetime", wraps=datetime) as clock, patch.object(gym, "summarize", wraps=gym.summarize) as calculate:
            clock.now.return_value = datetime(2026, 9, 30, 12, 24, tzinfo=timezone.utc)
            fresh = gym.current_summary()
            self.assertEqual(fresh, gym.current_summary())
            self.assertFalse(fresh["stale"])
            clock.now.return_value = clock.now.return_value.replace(minute=26)
            self.assertTrue(gym.current_summary()["stale"])
            self.assertFalse(fresh["stale"])
            self.assertEqual(calculate.call_count, 1)
            with self.csv.open("a") as out:
                out.write("2026-09-30T12:25:00Z,ok,71\n")
            self.assertEqual(gym.current_summary()["latest"]["value"], 71)
            self.csv.with_suffix(".json").write_text("{}")
            gym.current_summary()
            clock.now.return_value = clock.now.return_value.replace(minute=30, second=1)
            gym.current_summary()
            self.assertEqual(calculate.call_count, 4)
            self.csv.unlink()
            self.assertIsNone(gym.current_summary()["latest"])

    def test_does_not_cache_failure(self):
        with patch.object(gym, "summarize", side_effect=OSError):
            with self.assertRaises(OSError):
                gym.current_summary()
        self.assertIsNotNone(gym.current_summary())
        self.assertIsNotNone(gym._cached)
