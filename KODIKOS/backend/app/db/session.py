"""Engine, sessions and schema creation.

One session per request. Callers commit explicitly, so a transaction boundary is
always something we can point at in the code rather than a side effect of a
dependency teardown.

SQLite specifics are confined to :func:`build_engine`:
  * WAL journal, so a reader and the writer do not block each other
  * ``foreign_keys=ON``, because SQLite ignores foreign keys otherwise
  * ``busy_timeout``, so a short write contention waits instead of failing
Those pragmas are the reason a plain ``sqlite3`` file is not "real enough"; with
them it is.

Moving to PostgreSQL is a configuration change: no SQLite-specific SQL exists
outside this module.
"""

from __future__ import annotations

from typing import Iterator, Optional

from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from ..core.config import get_settings

_engine: Optional[Engine] = None
_session_factory: Optional[sessionmaker[Session]] = None


def is_sqlite(url: str) -> bool:
    return url.startswith("sqlite")


def _apply_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.execute("PRAGMA synchronous=NORMAL")
    finally:
        cursor.close()


def build_engine(url: str) -> Engine:
    """Build an engine for ``url``. Use ``sqlite://`` for a shared in-memory DB."""
    kwargs: dict = {"future": True}
    if is_sqlite(url):
        kwargs["connect_args"] = {"check_same_thread": False}
        if url in {"sqlite://", "sqlite:///:memory:"}:
            # Every new connection to ":memory:" is a new empty database, so all
            # sessions must share one connection to see the same data.
            kwargs["poolclass"] = StaticPool
    engine = create_engine(url, **kwargs)
    if is_sqlite(url):
        event.listen(engine, "connect", _apply_sqlite_pragmas)
    return engine


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = build_engine(get_settings().database_url)
    return _engine


def get_session_factory() -> sessionmaker[Session]:
    global _session_factory
    if _session_factory is None:
        _session_factory = sessionmaker(bind=get_engine(), expire_on_commit=False, future=True)
    return _session_factory


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, rolled back on error."""
    session = get_session_factory()()
    try:
        yield session
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def init_db(engine: Optional[Engine] = None) -> None:
    """Create any missing tables.

    Deliberately simple: this demo database holds disposable seed data. Before any
    real facility data exists, replace this with versioned migrations (Alembic).
    """
    from .base import Base
    from . import models  # noqa: F401  (import registers the tables on Base.metadata)

    Base.metadata.create_all(bind=engine or get_engine())


def check_database(engine: Optional[Engine] = None) -> bool:
    """Health probe: can we run a trivial query?"""
    try:
        with (engine or get_engine()).connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


def reset_engine() -> None:
    """Drop the cached engine and sessions. Used by tests and by demo reset."""
    global _engine, _session_factory
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _session_factory = None
