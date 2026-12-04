"""Key/value settings that must outlive a restart."""

from __future__ import annotations

from typing import Optional

from sqlalchemy.orm import Session

from ..db.models import SettingRow

SCHEMA_VERSION = "6"
KEY_SCHEMA_VERSION = "schema_version"
KEY_DEMO_SEED = "demo_seed"
KEY_CLOCK_OFFSET = "clock_offset_hours"


def get(session: Session, key: str) -> Optional[str]:
    row = session.get(SettingRow, key)
    return row.value if row is not None else None


def put(session: Session, key: str, value: str) -> SettingRow:
    row = session.get(SettingRow, key)
    if row is None:
        row = SettingRow(key=key, value=value)
        session.add(row)
    else:
        row.value = value
    return row
