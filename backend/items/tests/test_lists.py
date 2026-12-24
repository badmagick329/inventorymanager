from django.db import connection
from django.test.utils import CaptureQueriesContext
from items.tests.factories import (
    item_location_factory,
    order_factory,
    sale_factory,
    vendor_factory,
)
from items.tests.ledger import ledger
from users.tests.factories import user_factory


def test_location_totals_agree_with_the_items_list(ledger):
    pens = ledger.order("Pens", price_per_item=100, quantity=10)
    ledger.order("Ink", price_per_item=50, quantity=4)
    deleted = ledger.order("Paper", price_per_item=5, quantity=5)
    vendor = ledger.vendor()
    ledger.sale(pens, vendor, quantity=2, price_per_item=150, debt=0)
    ledger.sale(pens, vendor, quantity=3, price_per_item=150, debt=100)
    removed = ledger.sale(pens, vendor, quantity=1, price_per_item=999)
    removed.mark_as_deleted(ledger.user)
    deleted.mark_as_deleted(ledger.user)

    location = ledger.get("/locations").json()[0]
    items = ledger.get(f"/orders/{ledger.location.id}").json()

    assert location["spendings"] == 1200
    assert location["revenue"] == 650
    assert location["debt"] == 100
    assert location["profit"] == 150
    assert location["profit"] == sum(item["profit"] for item in items)
    assert ledger.get(f"/locations/{ledger.location.id}").json() == location


def query_count(ledger, path):
    with CaptureQueriesContext(connection) as queries:
        assert ledger.get(path).status_code == 200
    return len(queries)


def test_list_query_counts_do_not_grow_with_rows(
    ledger, user_factory, item_location_factory, order_factory
):
    first = ledger.order("Item")

    def add_rows(label):
        editor, _ = user_factory(username=f"editor {label}")
        vendor = ledger.vendor(f"Vendor {label}")
        ledger.sale(first, vendor, quantity=1, user=editor)
        order = ledger.order(f"Item {label}", user=editor)
        ledger.sale(order, vendor, quantity=1, user=editor)
        location = item_location_factory(name=label, users=[editor])
        order_factory(location=location, user=editor)

    paths = [
        f"/orders/{ledger.location.id}",
        f"/orders/detail/{first.id}",
        f"/sales/{first.id}",
        "/vendors",
        f"/vendors?order_id={first.id}",
        "/locations",
    ]
    add_rows("a")
    before = {path: query_count(ledger, path) for path in paths}
    for label in "bcde":
        add_rows(label)
    assert {path: query_count(ledger, path) for path in paths} == before


def test_vendors_of_an_item_show_only_what_is_due_on_it(ledger):
    pens, ink = ledger.order("Pens"), ledger.order("Ink")
    ali = ledger.vendor("Ali")
    ledger.sale(pens, ali, debt=10)
    ledger.sale(ink, ali, debt=20)
    ledger.sale(ink, ledger.vendor("Bilal"), debt=30)

    vendors = ledger.get(f"/vendors?order_id={pens.id}").json()

    assert [(v["name"], v["debt"]) for v in vendors] == [("Ali", 10)]
