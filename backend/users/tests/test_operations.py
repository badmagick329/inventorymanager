import io
import logging

import pytest
from django.core.management import call_command
from django.db import OperationalError
from items.models import ItemLocation
from items.tests.factories import item_location_factory
from rest_framework.test import APIClient
from users.models import AssistantMessage, UserAccount
from users.tests.factories import user_factory

LOGIN = "/api/users/auth/login"


@pytest.fixture
def console():
    handler = next(
        h for h in logging.getLogger().handlers if h.name == "console"
    )
    output = io.StringIO()
    original = handler.setStream(output)
    yield output
    handler.setStream(original)


def log_in(username, password="wrong", address="203.0.113.1"):
    return APIClient().post(
        LOGIN,
        {"username": username, "password": password},
        format="json",
        HTTP_X_FORWARDED_FOR=address,
    )


def test_login_limit_blocks_only_the_same_username_and_address(user_factory):
    sara, sara_password = user_factory(username="sara")
    ali, ali_password = user_factory(username="ali")
    for _ in range(30):
        assert log_in("sara").status_code == 401

    assert log_in("sara", sara_password).status_code == 429
    assert log_in("ali", ali_password).status_code == 200
    elsewhere = log_in("sara", sara_password, address="198.51.100.7")
    assert elsewhere.status_code == 200


def test_login_limit_cannot_be_dodged_with_a_forged_address(user_factory):
    user_factory(username="sara")
    for index in range(30):
        log_in("sara", address=f"10.0.0.{index}, 203.0.113.1")
    assert (
        log_in("sara", address="10.9.9.9, 203.0.113.1").status_code == 429
    )


@pytest.mark.django_db
@pytest.mark.parametrize("body", [[], [1], {}, {"username": {"a": 1}}])
def test_malformed_login_is_refused(body):
    response = APIClient().post(LOGIN, body, format="json")
    assert response.status_code == 401


def test_account_endpoint_only_allows_admin_deletion(user_factory):
    user, _ = user_factory()
    admin, _ = user_factory(username="admin", is_admin=True)
    client = APIClient()
    path = f"/api/users/{admin.id}"
    client.force_authenticate(user)
    assert client.get(path).status_code == 403
    assert client.delete(path).status_code == 403
    client.force_authenticate(admin)
    assert client.get(path).status_code == 405


def test_django_admin_does_not_offer_user_accounts(user_factory):
    admin, password = user_factory(is_admin=True)
    client = APIClient()
    client.login(username=admin.username, password=password)
    assert client.get("/admin/").status_code == 200
    assert client.get("/admin/users/useraccount/").status_code == 404
    assert client.get("/admin/users/useraccount/add/").status_code == 404


@pytest.mark.django_db
def test_health_needs_no_login_and_is_not_throttled():
    client = APIClient()
    for _ in range(40):
        response = client.get("/api/health")
        assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_reports_an_unreachable_database(monkeypatch):
    def unreachable():
        raise OperationalError("connection refused")

    monkeypatch.setattr("backend.health.connection.cursor", unreachable)
    assert APIClient().get("/api/health").status_code == 503


def test_unhandled_errors_reach_the_console_with_a_traceback(
    console, monkeypatch, settings, user_factory
):
    settings.DEBUG = False
    user, _ = user_factory()

    def broken(*args, **kwargs):
        raise ZeroDivisionError("ledger exploded")

    monkeypatch.setattr("users.views.UserAccountSerializer", broken)
    client = APIClient(raise_request_exception=False)
    client.force_authenticate(user)

    assert client.get("/api/users/me").status_code == 500
    assert "Traceback" in console.getvalue()
    assert "ZeroDivisionError: ledger exploded" in console.getvalue()


def ask_assistant(monkeypatch, user, location, events):
    monkeypatch.setattr(
        "users.views.configuration", lambda: ("gpt-6-luna", "high")
    )
    monkeypatch.setattr("users.views.stream_answer", events)
    client = APIClient()
    client.force_authenticate(user)
    response = client.post(
        "/api/users/assistant/messages",
        {"locationId": location.id, "message": "Hello"},
        format="json",
    )
    return b"".join(response.streaming_content).decode()


def test_assistant_failure_is_logged_with_a_traceback(
    console, monkeypatch, user_factory, item_location_factory
):
    user, _ = user_factory()

    def fail(*args):
        raise ValueError("model exploded")

    body = ask_assistant(
        monkeypatch, user, item_location_factory(users=[user]), fail
    )
    assert "event: error" in body
    assert "ValueError: model exploded" in console.getvalue()


def test_unset_price_does_not_fail_a_finished_answer(
    monkeypatch, user_factory, item_location_factory
):
    for name in ("INPUT", "CACHED_INPUT", "OUTPUT"):
        monkeypatch.setenv(
            f"OPENAI_COST_GPT_6_LUNA_{name}_PER_MILLION", ""
        )
    user, _ = user_factory()
    body = ask_assistant(
        monkeypatch,
        user,
        item_location_factory(users=[user]),
        lambda *args: iter(
            (
                ("delta", "Hello"),
                (
                    "complete",
                    {"model": "gpt-6-luna", "usage": {"total_tokens": 2}},
                ),
            )
        ),
    )
    assert "event: complete" in body
    assert "event: error" not in body
    assert AssistantMessage.objects.get(role="assistant").content == "Hello"


@pytest.mark.django_db
def test_seed_e2e_can_run_twice():
    for _ in range(2):
        call_command("seed_e2e", stdout=io.StringIO())
    assert UserAccount.objects.count() == 2
    assert ItemLocation.objects.get().users.count() == 2
