"""Shared fixtures.

Importing the app is deliberately done inside the fixture: a test module that
imports ``main`` at module level would trigger configuration validation before
``monkeypatch`` can set up the environment.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def client():
    """A FastAPI test client. No lifespan, so the simulator never ticks."""
    from fastapi.testclient import TestClient

    from main import app

    return TestClient(app)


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
