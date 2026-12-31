"""Keep one public gym summary warm between recorder writes."""
import csv
from datetime import datetime
import logging
import os
from pathlib import Path
from threading import Lock, Thread
from time import sleep

from affluenza import CSV_PATH, UTC, summarize

_lock = Lock()
_cached = None


def _fingerprint(path):
    try:
        info = path.stat()
        return info.st_ino, info.st_size, info.st_mtime_ns
    except FileNotFoundError:
        return None


def _key(now):
    forecast = Path(os.environ.get("AFFLUENZA_FORECAST", CSV_PATH.with_name("forecast.json")))
    # The elapsed coverage and 06:00 Zurich day boundary change on ten-minute ticks.
    return int(now.timestamp()) // 600, _fingerprint(CSV_PATH), _fingerprint(forecast)


def current_summary():
    global _cached
    with _lock:
        now = datetime.now(UTC)
        key = _key(now)
        if _cached is None or _cached[0] != key:
            result = summarize(CSV_PATH, now)
            # If a file changed mid-read, the next request must recompute it.
            if _key(now) == key:
                _cached = key, result
            return result
        result = _cached[1]
        latest = result["latest"]
        # The stale warning can change between ticks even if the recorder stopped.
        stale = not latest or (now - datetime.fromisoformat(latest["timestamp"])).total_seconds() > 1500
        return {**result, "stale": stale}


def _watch_recordings():
    while True:
        try:
            current_summary()
        except (OSError, ValueError, csv.Error):
            logging.exception("Could not prepare gym summary")
        sleep(5)


def warm_gym_summary():
    Thread(target=_watch_recordings, name="gym-summary", daemon=True).start()
