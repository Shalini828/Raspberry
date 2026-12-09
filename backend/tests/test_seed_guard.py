"""The demo seed scripts must refuse to run outside development and test."""
import pytest

from app.core import config
from app.core.config import require_dev_or_test
from scripts import seed_demo, seed_verification


@pytest.mark.parametrize("env", ["development", "test"])
def test_guard_allows_development_and_test(monkeypatch, env):
    monkeypatch.setattr(config.settings, "APP_ENV", env)
    require_dev_or_test("seed")   # no exception


@pytest.mark.parametrize("env", ["staging", "production"])
def test_guard_refuses_other_environments(monkeypatch, env):
    monkeypatch.setattr(config.settings, "APP_ENV", env)
    with pytest.raises(SystemExit, match=f"APP_ENV is '{env}'"):
        require_dev_or_test("seed")


@pytest.mark.parametrize("script", [seed_demo, seed_verification])
def test_seed_scripts_stop_before_touching_the_database(monkeypatch, script):
    monkeypatch.setattr(config.settings, "APP_ENV", "production")

    def no_database():
        raise AssertionError("the seed script opened a database session in production")

    monkeypatch.setattr(script, "SessionLocal", no_database)
    with pytest.raises(SystemExit, match="Refusing to"):
        script.main()
