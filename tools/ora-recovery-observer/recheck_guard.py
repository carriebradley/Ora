"""Prototype read-only final gate for a recovery observer. Never dispatches."""
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from enum import Enum
import re
from zoneinfo import ZoneInfo

from recovery_guard import Outcome, Snapshot, decide

BOSTON = ZoneInfo('America/New_York')
MAX_READ_AGE = timedelta(minutes=2)


class Gate(str, Enum):
    NO_CANDIDATE = 'NO_CANDIDATE'
    STALE = 'OBSERVATION_STALE_OR_REORDERED'
    CHANGED = 'EVIDENCE_CHANGED'
    ALREADY_REQUESTED = 'ALREADY_REQUESTED'
    CONFIRMED = 'STILL_WOULD_DISPATCH'


@dataclass(frozen=True)
class Readback:
    snapshot: Snapshot
    main_sha: str | None
    completed_at: datetime
    started_at: datetime | None = None


def confirm(initial, fresh, now, *, already_requested=None):
    """Require the same pinned main and same validated RSS in two reads.

    The decision still doesn't confer permission to write. An eventual
    dispatcher must use its own persistent idempotency and runner safeguards.
    """
    if already_requested is None:
        return Outcome.UNKNOWN
    if already_requested:
        return Gate.ALREADY_REQUESTED
    stamps = (initial.started_at, initial.completed_at,
              fresh.started_at, fresh.completed_at, now)
    if any(t is None or t.utcoffset() is None for t in stamps):
        return Gate.STALE
    day = now.astimezone(BOSTON).date()
    # The oldest component may have been fetched at the start of the probe.
    # Use UTC instants for age, but Boston dates for the day being recovered.
    start, first, next_start, second, instant = (t.astimezone(timezone.utc) for t in stamps)
    if (not start <= first < next_start <= second <= instant
        or instant - start > MAX_READ_AGE
        or any(t.astimezone(BOSTON).date() != day for t in stamps)
        or any(r.snapshot.target != day for r in (initial, fresh))):
        return Gate.STALE
    if decide(initial.snapshot) != Outcome.CANDIDATE:
        return Gate.NO_CANDIDATE
    latest = decide(fresh.snapshot)
    if latest != Outcome.CANDIDATE:
        return latest
    if (not re.fullmatch('[0-9a-f]{40}',initial.main_sha or '')
        or initial.main_sha != fresh.main_sha
        or initial.snapshot.rss != fresh.snapshot.rss):
        return Gate.CHANGED
    return Gate.CONFIRMED
