"""Dispatch order rules: a proposal is inert until a named human approves it.

Two facts must hold, and both are enforced by the database as well as here:

* a proposal moves no lot - ``PENDING`` is an *order* state, never a *lot* state;
* only an approval changes lot state, and it names the person who approved.

This module stays pure: constants and small predicates, so the service, the API
and the tests cannot disagree about what "expired" or "pending" mean.
"""

from __future__ import annotations

# Order lifecycle. Kept as a database CHECK so an invalid state cannot be stored.
PENDING = "PENDING"
APPROVED = "APPROVED"
REJECTED = "REJECTED"
STATUSES = (PENDING, APPROVED, REJECTED)

# A truck should not be in transit for more than a week; the queue's transit-aware
# ranking (slice 3) assumes a realistic horizon.
MAX_TRANSIT_H = 168


def is_expired(safe_days_remaining: float) -> bool:
    """A lot with no remaining commercial life cannot be dispatched (FR-21).

    Remaining life is clamped at zero by the shelf-life heuristic, so this is the
    same predicate the queue uses to call a lot critical - expressed once.
    """
    return safe_days_remaining <= 0.0
