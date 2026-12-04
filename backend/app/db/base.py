"""Declarative base for every table.

Kept separate from ``models.py`` so that tests and migration helpers can import
the metadata without importing every model.
"""

from __future__ import annotations

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Shared SQLAlchemy 2.0 declarative base."""
