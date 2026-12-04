"""Shared fixtures.

Importing the app is deliberately done inside the fixture: a test module that
imports ``main`` at module level would trigger configuration validation and
engine creation before ``monkeypatch`` can set up a per-test database.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture(autouse=True)
def clean_smartstock_env(monkeypatch):
    """Every test starts from the documented defaults, not the developer's shell."""
    from app.core.config import reset_settings_cache

    for name in list(os.environ):
        if name.startswith("SMARTSTOCK_"):
            monkeypatch.delenv(name, raising=False)
    reset_settings_cache()
    yield
    reset_settings_cache()


@pytest.fixture(autouse=True)
def test_database(monkeypatch, tmp_path):
    """A private, fully seeded database per test.

    A real file (not ``:memory:``) so that a test can close the engine, reopen it
    and prove the data survived - that is exactly the restart guarantee.
    """
    from app.core.config import reset_settings_cache
    from app.db import seed
    from app.db.session import (
        get_session_factory,
        init_db,
        reset_engine,
    )

    monkeypatch.setenv("SMARTSTOCK_DATABASE_URL", f"sqlite:///{tmp_path / 'test.db'}")
    reset_settings_cache()
    reset_engine()

    init_db()
    with get_session_factory()() as session:
        seed.seed_if_empty(session)
        session.commit()

    yield

    reset_engine()
    reset_settings_cache()


@pytest.fixture()
def client():
    """A FastAPI test client.

    The lifespan is not run: the database is built by ``test_database`` and the
    background simulator must not tick during a test.
    """
    from fastapi.testclient import TestClient

    from main import app

    return TestClient(app)


@pytest.fixture()
def session():
    """A session on the current test database."""
    from app.db.session import get_session_factory

    with get_session_factory()() as db_session:
        yield db_session
