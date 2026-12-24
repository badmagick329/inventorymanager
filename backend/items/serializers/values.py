from collections.abc import Mapping
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal
from math import isfinite

from users.models import UserAccount
from utils.errors import ValidationErrorWithMessage

CENT = Decimal("0.01")
MONEY_LIMIT = Decimal("100000000")
QUANTITY_LIMIT = 2_147_483_647
DELETED_USER = "Deleted user"


def to_money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def parse_money(
    data: Mapping, name: str, error_key: str, label: str, minimum: Decimal
) -> Decimal:
    value = data.get(name)
    if value is None:
        raise ValidationErrorWithMessage(
            {error_key: [f"{label} is required."]}
        )
    if (
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not isfinite(value)
    ):
        raise ValidationErrorWithMessage(
            {error_key: [f"{label} must be a number."]}
        )
    amount = Decimal(str(value))
    if abs(amount) >= MONEY_LIMIT - CENT / 2:
        raise ValidationErrorWithMessage({error_key: [f"{label} is too large."]})
    if to_money(amount) < minimum:
        problem = (
            "cannot be negative" if minimum == 0 else "must be greater than 0"
        )
        raise ValidationErrorWithMessage({error_key: [f"{label} {problem}."]})
    return amount


def parse_quantity(data: Mapping) -> int:
    value = data.get("quantity")
    if (
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not isfinite(value)
        or value != int(value)
    ):
        raise ValidationErrorWithMessage(
            {"quantity": ["Quantity must be a whole number."]}
        )
    if value <= 0:
        raise ValidationErrorWithMessage(
            {"quantity": ["Quantity must be greater than 0."]}
        )
    if value > QUANTITY_LIMIT:
        raise ValidationErrorWithMessage(
            {"quantity": ["Quantity is too large."]}
        )
    return int(value)


def parse_name(data: Mapping, name: str, message: str) -> str:
    value = data.get(name)
    if not isinstance(value, str) or not value.strip():
        raise ValidationErrorWithMessage({name: [message]})
    return value.strip()


def amount_due(price: Decimal, quantity: int, amount_paid: Decimal) -> Decimal:
    total = to_money(price * quantity)
    paid = to_money(amount_paid)
    if paid > total:
        raise ValidationErrorWithMessage(
            {
                "amount_paid": [
                    f"Amount paid cannot be greater than {total} "
                    "for this sale."
                ]
            }
        )
    return min(total - paid, to_money(price) * quantity)


def timestamp(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat(timespec="microseconds")


def username_of(user: UserAccount | None) -> str:
    return user.username if user else DELETED_USER
