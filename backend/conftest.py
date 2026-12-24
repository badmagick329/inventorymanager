from typing import Any, Generator

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient


@pytest.fixture(autouse=True)
def fast_password_hasher(settings):
    settings.PASSWORD_HASHERS = [
        "django.contrib.auth.hashers.MD5PasswordHasher"
    ]


@pytest.fixture(autouse=True)
def empty_throttle_cache():
    cache.clear()


@pytest.fixture(scope="function")
def api_client() -> Generator[APIClient, Any, None]:
    """
    Fixture to provide an API client
    :return: APIClient
    """
    yield APIClient()
