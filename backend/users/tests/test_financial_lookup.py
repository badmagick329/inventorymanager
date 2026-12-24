from decimal import Decimal

import pytest
from items.tests.factories import (
    item_location_factory,
    order_factory,
    sale_factory,
    vendor_factory,
)
from items.models import Order, Vendor
from items.tests.ledger import ledger
from users.assistant import financial_lookup
from users.tests.factories import user_factory


def lookup(ledger, query_type, **filters):
    return financial_lookup(
        ledger.user,
        ledger.location.id,
        {
            "query_type": query_type,
            "location_name": None,
            "vendor_name": None,
            "order_name": None,
            "limit": 10,
            **filters,
        },
    )


@pytest.fixture
def owed(ledger):
    pens, ink = ledger.order("Pens"), ledger.order("Ink")
    ali, bilal = ledger.vendor("Ali"), ledger.vendor("Bilal")
    ledger.sale(pens, ali, quantity=1, debt=10)
    ledger.sale(ink, ali, quantity=1, debt=20)
    ledger.sale(pens, bilal, quantity=1, debt=40)
    return ledger


@pytest.mark.parametrize(
    ("filters", "due"),
    [
        ({"order_name": "pens"}, 50),
        ({"vendor_name": "ali"}, 30),
        ({"order_name": "Pens", "vendor_name": "Ali"}, 10),
        ({"order_name": "Ink", "vendor_name": "Bilal"}, 0),
    ],
)
def test_debt_lookups_apply_item_and_vendor_together(owed, filters, due):
    for query_type in ("vendor_debt", "debt_summary"):
        result = lookup(owed, query_type, **filters)
        assert result["total_due_rs"] == due
        assert sum(r["due_rs"] for r in result["outstanding_debt"]) == due
    unpaid = lookup(owed, "unpaid_sales", **filters)["unpaid_sales"]
    assert sum(row["due_rs"] for row in unpaid) == due


def test_debt_lookup_asks_about_an_unknown_item(owed):
    assert "clarification" in lookup(owed, "debt_summary", order_name="Glue")


def test_deleted_vendor_and_item_are_found_while_they_owe(owed):
    Vendor.objects.filter(name="Ali").update(deleted=True)
    Order.objects.filter(name="Ink").update(deleted=True)
    result = lookup(
        owed, "vendor_debt", vendor_name="Ali", order_name="Ink"
    )
    assert result["total_due_rs"] == 20

    owed.vendor("Hamza").mark_as_deleted(owed.user)
    assert "clarification" in lookup(owed, "vendor_debt", vendor_name="Hamza")


def test_profit_lists_hold_only_profit_or_only_loss(ledger):
    vendor = ledger.vendor()
    for name, price in (("Gain", 150), ("Loss", 50), ("Even", 100)):
        order = ledger.order(name, price_per_item=100)
        ledger.sale(
            order, vendor, quantity=1, price_per_item=price, debt=0
        )
    ledger.order("Unsold", price_per_item=100)

    summary = lookup(ledger, "financial_summary")
    assert summary["total_profit_rs"] == Decimal("0")
    losses = lookup(ledger, "loss_making_orders")["orders"]
    gains = lookup(ledger, "profit_orders")["orders"]
    assert [r["item"] for r in losses] == ["Loss"]
    assert [r["item"] for r in gains] == ["Gain"]
    assert summary["loss_making_orders"] == losses
    assert summary["most_profitable_orders"] == gains


def test_lookup_works_after_the_editor_is_deleted(ledger, user_factory):
    ali, _ = user_factory(username="ali")
    ledger.sale(
        ledger.order(user=ali), ledger.vendor(), debt=25, user=ali
    )
    ali.delete()
    assert lookup(ledger, "debt_summary")["total_due_rs"] == 25
    assert lookup(ledger, "financial_summary")["loss_making_orders"]
