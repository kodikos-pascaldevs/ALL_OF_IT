"""TASK-06b regression guard: data must survive a restart, and the database must
enforce the rules that matter.

A green suite that only exercises the HTTP layer would not notice if persistence
silently fell back to memory. These tests close the engine on purpose.
"""

from __future__ import annotations

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.core.config import get_settings
from app.db.models import LotRow
from app.db.session import get_session_factory, init_db, reset_engine
from app.repositories import lot_repo, setting_repo


def _reopen_database() -> None:
    """Simulate a process restart: drop the engine, rebuild it on the same file."""
    reset_engine()
    init_db()


def test_seed_data_is_present_after_reopen():
    with get_session_factory()() as session:
        before = [lot.lot_id for lot in lot_repo.list_lots(session)]

    _reopen_database()

    with get_session_factory()() as session:
        after = [lot.lot_id for lot in lot_repo.list_lots(session)]

    assert len(after) == len(before) > 0
    assert after == before


def test_a_new_lot_survives_a_restart(client):
    payload = {
        "crop": "Tomatoes / Greenhouse",
        "room_id": "ROOM-1",
        "supplier": "Test Farm",
        "weight_kg": 500,
        "intake_quality_score": 0.85,
        "pre_arrival_delay_hours": 3,
    }
    created = client.post("/api/lots", json=payload)
    assert created.status_code == 200
    lot_id = created.json()["lot_id"]

    _reopen_database()

    with get_session_factory()() as session:
        row = lot_repo.get_lot(session, lot_id)

    assert row is not None, "the lot vanished across a restart"
    assert row.weight_kg == 500
    assert row.supplier == "Test Farm"


def test_seeding_is_idempotent():
    from app.db import seed

    with get_session_factory()() as session:
        count_before = lot_repo.count_lots(session)
        assert seed.seed_if_empty(session) is False
        session.commit()
        count_after = lot_repo.count_lots(session)

    assert count_after == count_before


def test_new_lot_ids_do_not_collide_after_a_restart(client):
    first = client.post(
        "/api/lots",
        json={"crop": "Potato (Early Harvest)", "room_id": "ROOM-1", "weight_kg": 100},
    ).json()["lot_id"]

    _reopen_database()

    second = client.post(
        "/api/lots",
        json={"crop": "Potato (Early Harvest)", "room_id": "ROOM-1", "weight_kg": 100},
    ).json()["lot_id"]

    assert first != second


def test_schema_version_is_recorded(session):
    assert setting_repo.get(session, setting_repo.KEY_SCHEMA_VERSION) == setting_repo.SCHEMA_VERSION
    assert setting_repo.get(session, setting_repo.KEY_DEMO_SEED) is not None


def test_foreign_keys_are_enforced_by_the_database(session):
    session.add(
        LotRow(
            lot_id="LOT-999",
            crop="Citrus (Washington Navel)",
            room_id="ROOM-DOES-NOT-EXIST",
            supplier="Ghost",
            weight_kg=100,
            value_dzd=14000,
            intake_quality_score=0.9,
            pre_arrival_delay_hours=0,
            days_in_storage=0,
            excursion_penalty_days=0.0,
            safe_days_remaining=10.0,
            urgency="SAFE",
            status="IN_STORAGE",
        )
    )
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_sqlite_pragmas_are_on():
    with get_session_factory()() as session:
        assert session.execute(text("PRAGMA foreign_keys")).scalar() == 1
        assert session.execute(text("PRAGMA journal_mode")).scalar().lower() == "wal"


def test_database_health_probe():
    from app.db.session import check_database

    assert check_database() is True


def test_default_database_is_a_file_not_memory(monkeypatch):
    """The shipped config must persist, not quietly live in RAM."""
    from app.core.config import reset_settings_cache

    monkeypatch.delenv("SMARTSTOCK_DATABASE_URL", raising=False)
    reset_settings_cache()
    url = get_settings().database_url

    assert url.startswith("sqlite:///")
    assert ":memory:" not in url
    assert url.endswith(".db")
