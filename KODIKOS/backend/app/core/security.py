"""Machine-to-machine authentication for telemetry ingestion.

There is no user sign-in yet (TASK-37), so the one write path a machine can reach -
``POST /api/telemetry`` - is protected by a shared key from the environment.

Two deliberate defaults:

* **No key configured means every write is refused** (503), not accepted. An open
  ingest endpoint lets anyone forge a cold-chain record, and a forged record is
  worse than a missing one, because it looks like evidence.
* **A wrong key is 401**, compared in constant time so a caller cannot learn the
  key one byte at a time from response timing.

The key never appears in logs or in ``/api/health``; only whether one is set.
"""

from __future__ import annotations

import hmac
from typing import Annotated, Optional

from fastapi import Header, HTTPException

from .config import get_settings

TELEMETRY_KEY_HEADER = "X-Telemetry-Key"


def _matches(provided: str, expected: str) -> bool:
    # compare_digest is constant-time for equal-length inputs. Encoding first keeps
    # it working for any non-ASCII key instead of raising TypeError.
    return hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))


def require_telemetry_key(
    x_telemetry_key: Annotated[Optional[str], Header(alias=TELEMETRY_KEY_HEADER)] = None,
) -> None:
    """FastAPI dependency: refuse the request unless the machine key matches."""
    expected = get_settings().telemetry_key

    if not expected:
        raise HTTPException(
            status_code=503,
            detail=(
                "Telemetry ingestion is disabled: SMARTSTOCK_TELEMETRY_KEY is not "
                "configured. Set it to enable machine writes."
            ),
        )

    if not x_telemetry_key or not _matches(x_telemetry_key, expected):
        raise HTTPException(status_code=401, detail="Invalid or missing telemetry key.")
