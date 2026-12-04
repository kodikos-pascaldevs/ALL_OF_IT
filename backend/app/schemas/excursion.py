"""Excursion records as the API returns them."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class ExcursionRecord(BaseModel):
    """One out-of-range period in a room.

    ``duration_min`` is 0 for an event shorter than a minute; the UI shows
    "<1 min" rather than inventing a minute. ``penalty_days`` is 0 while the event
    is still open, because the charge is applied when it closes.
    """

    excursion_id: int
    room_id: str
    crop: str
    started_at: str
    ended_at: Optional[str] = None
    peak_temp_c: float
    duration_min: int
    penalty_days: float
    status: str
