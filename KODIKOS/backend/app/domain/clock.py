"""Time access for the domain.

All ageing code must read "now" through this module, never from
``datetime.now()`` directly. The demo will later need a simulated clock that can
be advanced, and a single seam is what makes that possible without touching the
domain rules.
"""

from __future__ import annotations

from datetime import datetime, timezone


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def utc_now_iso() -> str:
    return utc_now().isoformat()
