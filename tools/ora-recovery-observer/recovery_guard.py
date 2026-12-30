"""Read-only decision core. It neither retrieves data nor dispatches jobs.

The caller must supply validated, same-Boston-date observations. None denotes
a failed/unknown observation, not absence. Fingerprints must represent all
appointed text sections, not audio, and be an empty string after a successful read
and incomplete date validation.
"""
from dataclasses import dataclass
from datetime import date
from enum import Enum

class Outcome(str, Enum):
    UNKNOWN = 'EVIDENCE_UNAVAILABLE'
    LIVE = 'VERIFIED_LIVE'
    LIVE_UNCONFIRMED = 'LIVE_WITHOUT_SOURCE_CONFIRMATION'
    REVIEW = 'TEXT_DISAGREEMENT'
    PAGES = 'PAGES_LAG'
    RUN = 'WAIT_RUN_ACTIVE'
    PR = 'WAIT_PR_OPEN'
    SOURCE = 'SOURCE_NOT_READY'
    SOURCE_MISMATCH = 'SOURCE_DATE_MISMATCH'
    PRIOR = 'INVESTIGATE_PRIOR_ATTEMPT'
    EARLY = 'BEFORE_DEADLINE'
    CANDIDATE = 'WOULD_DISPATCH'
    PROTECTION = 'BRANCH_PROTECTION_NOT_CONFIRMED'

@dataclass(frozen=True)
class Snapshot:
    target: date
    observed_on: date
    source_date: date | None
    # Empty string represents a successful read with no complete text.
    main: str | None
    pages: str | None
    rss: str | None
    open_import_pr: bool | None
    active_import: bool | None
    finished_today_attempt: bool | None
    after_deadline: bool
    protected: bool | None = None

def decide(s: Snapshot) -> Outcome:
    if s.target != s.observed_on or (s.source_date and s.source_date != s.target):
        return Outcome.SOURCE_MISMATCH
    if s.main is None or s.pages is None:
        return Outcome.UNKNOWN
    if s.main:
        if s.pages == s.main:
            if not s.rss or s.source_date != s.target:
                # Already present: never import again just to repair missing source evidence.
                return Outcome.LIVE_UNCONFIRMED
            if s.rss != s.main:
                return Outcome.REVIEW
            return Outcome.LIVE
        return Outcome.REVIEW if s.pages else Outcome.PAGES
    if s.pages:
        return Outcome.REVIEW
    if s.open_import_pr:
        return Outcome.PR
    if s.active_import:
        return Outcome.RUN
    if any(x is None for x in (s.open_import_pr,s.active_import,s.rss,s.finished_today_attempt)):
        return Outcome.UNKNOWN
    if not s.rss:
        return Outcome.SOURCE
    if s.source_date is None:
        return Outcome.UNKNOWN
    if s.finished_today_attempt:
        return Outcome.PRIOR
    if not s.after_deadline:
        return Outcome.EARLY
    if s.protected is not True:
        return Outcome.PROTECTION
    return Outcome.CANDIDATE
