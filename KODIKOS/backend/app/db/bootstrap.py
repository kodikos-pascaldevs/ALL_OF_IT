"""One way to prepare the database.

Both the API startup and the tests call this, so "the schema exists and an empty
demo database is seeded" cannot be implemented twice and drift.
"""

from __future__ import annotations

import logging

from . import seed
from .session import get_session_factory, init_db

logger = logging.getLogger("smartstock.db")


def prepare_database() -> bool:
    """Create or upgrade the schema, then seed if the database is empty.

    Returns True when seeding happened. Never overwrites existing data, so a
    restart cannot destroy a lot the operator just created.
    """
    init_db()
    with get_session_factory()() as session:
        try:
            seeded = seed.seed_if_empty(session)
            session.commit()
        except Exception:
            session.rollback()
            raise
    if seeded:
        logger.info("Seeded the demo dataset")
    return seeded
