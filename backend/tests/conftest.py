"""Pytest configuration and fixtures.

Environment is configured *before* importing the application so Settings picks
up the dedicated test database, isolated upload directory and test secret.
"""

from __future__ import annotations

import os
import shutil
import tempfile
from pathlib import Path

from dotenv import dotenv_values

BACKEND_DIR = Path(__file__).resolve().parents[1]
ENV_FILE = BACKEND_DIR / ".env"
env_values = dotenv_values(ENV_FILE) if ENV_FILE.exists() else {}

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL") or env_values.get("TEST_DATABASE_URL")
if not TEST_DATABASE_URL:
    raise RuntimeError("TEST_DATABASE_URL is required to run the test suite")

TEST_UPLOAD_DIR = Path(tempfile.mkdtemp(prefix="careersphere-test-uploads-"))

os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["ENVIRONMENT"] = "test"
os.environ["SECRET_KEY"] = "test-key-7f3a9c1e5b2d4f6a8c0e2b4d6f8a1c3e5b7d9f0a2c4e6b8d"
os.environ["COOKIE_SECURE"] = "false"
os.environ["RATE_LIMIT_PER_MINUTE"] = "1000"
os.environ["UPLOAD_DIR"] = str(TEST_UPLOAD_DIR)
os.environ["AI_PROVIDER"] = "local"
os.environ["SEED_DEMO_PASSWORD"] = "TestSeedPass123!"
os.environ["ENABLE_DOCS"] = "true"
os.environ["LOG_LEVEL"] = "WARNING"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

import app.models  # noqa: E402,F401  (register all tables)
from app.core.rate_limit import rate_limiter  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def database_schema():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)
    shutil.rmtree(TEST_UPLOAD_DIR, ignore_errors=True)


@pytest.fixture(autouse=True)
def clean_database():
    rate_limiter.reset()
    yield
    table_names = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE TABLE {table_names} RESTART IDENTITY CASCADE"))


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client
