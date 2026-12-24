import pytest
from items.tests.factories import (
    item_location_factory,
    order_factory,
    sale_factory,
    vendor_factory,
)
from items.models import Order, Vendor
from items.tests.ledger import NEW_ORDER, NEW_SALE, ledger
from users.tests.factories import user_factory


def test_deleting_a_sale_credits_the_deleter_and_keeps_the_sale_price(
    ledger, user_factory
):
    ali, _ = user_factory(username="ali")
    order = ledger.order(user=ali)
    sale = ledger.sale(order, ledger.vendor(), price_per_item=150, user=ali)
    order.refresh_from_db()
    order.current_sale_price = 200
    order.save(user=ali)

    assert ledger.delete(f"/sales/detail/{sale.id}").status_code == 204

    item = ledger.get(f"/orders/detail/{order.id}").json()
    assert item["currentSalePrice"] == 200
    assert item["lastModifiedBy"] == "sara"
    history = ledger.get(f"/locations/history/{ledger.location.id}").json()
    deleted_sale = history["results"][0]["sales"][0]["first"]
    assert deleted_sale["deleted"]
    assert deleted_sale["lastModifiedBy"] == "sara"


def test_item_and_vendor_that_are_owed_cannot_be_deleted(ledger):
    order = ledger.order()
    vendor = ledger.vendor()
    sale = ledger.sale(order, vendor, debt=950)

    for path, record in (
        (f"/orders/detail/{order.id}", "item"),
        (f"/vendors/{vendor.id}", "vendor"),
    ):
        response = ledger.delete(path)
        assert response.status_code == 400
        assert response.json() == {
            "errors": [
                f"Rs 950 is still due on this {record}. "
                "Record the payment before deleting it."
            ]
        }
    assert not Order.objects.get().deleted
    assert not Vendor.objects.get().deleted

    paid = ledger.patch(
        f"/sales/detail/{sale.id}", ledger.sale_form(sale, amountPaid=1000)
    )
    assert paid.status_code == 200, paid.json()
    assert ledger.delete(f"/orders/detail/{order.id}").status_code == 204
    assert ledger.delete(f"/vendors/{vendor.id}").status_code == 204


def test_vendor_list_keeps_deleted_vendors_that_owe_money(ledger):
    order = ledger.order()
    owing, settled = ledger.vendor("Ali"), ledger.vendor("Bilal")
    active = ledger.vendor("Hamza")
    ledger.sale(order, owing, quantity=1, debt=100)
    ledger.sale(order, settled, quantity=1, debt=0)
    Vendor.objects.exclude(id=active.id).update(deleted=True)

    for path in ("/vendors", f"/vendors?location_id={ledger.location.id}"):
        assert [
            (v["name"], v["debt"], v["deleted"])
            for v in ledger.get(path).json()
        ] == [("Ali", 100, True), ("Hamza", 0, False)]


@pytest.fixture
def owed_on_deleted_item(ledger):
    order = ledger.order()
    vendor = ledger.vendor()
    sale = ledger.sale(order, vendor, price_per_item=150, quantity=2)
    Order.objects.filter(id=order.id).update(
        deleted=True, current_sale_price=200
    )
    return ledger, order, vendor, sale


def test_payment_on_a_deleted_item_changes_only_the_amount_due(
    owed_on_deleted_item,
):
    ledger, order, vendor, sale = owed_on_deleted_item
    before = ledger.get(f"/sales/detail/{sale.id}").json()
    receivables = f"/receivables/vendors/{vendor.id}"
    row = ledger.get(receivables).json()["results"][0]
    assert row["lastModified"] == before["lastModified"]

    response = ledger.patch(
        f"/sales/detail/{sale.id}",
        {"amountPaid": 100, "lastModified": row["lastModified"]},
    )

    assert response.status_code == 200, response.json()
    changed = {k for k, v in response.json().items() if before[k] != v}
    assert changed == {"debt", "lastModified"}
    assert response.json()["debt"] == 200
    item = Order.objects.get()
    assert item.deleted
    assert item.current_sale_price == 200


def test_other_edits_on_a_deleted_item_are_refused(owed_on_deleted_item):
    ledger, _, _, sale = owed_on_deleted_item
    path = f"/sales/detail/{sale.id}"
    last_modified = ledger.get(path).json()["lastModified"]

    refused = ledger.patch(
        path,
        {"amountPaid": 100, "quantity": 1, "lastModified": last_modified},
    )
    assert refused.status_code == 400
    assert list(refused.json()) == ["quantity"]
    overpaid = ledger.patch(
        path, {"amountPaid": 301, "lastModified": last_modified}
    )
    assert overpaid.status_code == 400
    assert list(overpaid.json()) == ["amount_paid"]
    assert ledger.patch(path, {"amountPaid": 100}).status_code == 400
    stale = ledger.patch(path, {"amountPaid": 100, "lastModified": "x"})
    assert stale.status_code == 409
    assert ledger.get(path).json()["debt"] == 300


def test_paying_a_deleted_vendors_sale_leaves_the_vendor_deleted(ledger):
    vendor = ledger.vendor()
    sale = ledger.sale(ledger.order(), vendor)
    Vendor.objects.update(deleted=True)

    response = ledger.patch(
        f"/sales/detail/{sale.id}", ledger.sale_form(sale, amountPaid=1000)
    )

    assert response.status_code == 200, response.json()
    assert Vendor.objects.get().deleted


def test_identical_active_item_is_refused_until_the_first_is_deleted(ledger):
    path = f"/orders/{ledger.location.id}"
    first = ledger.post(path, NEW_ORDER).json()

    duplicate = ledger.post(path, {**NEW_ORDER, "name": "PENS"})
    assert duplicate.status_code == 400
    assert duplicate.json() == {
        "name": ["An identical item already exists at this location"]
    }

    assert ledger.delete(f"/orders/detail/{first['id']}").status_code == 204
    assert ledger.post(path, NEW_ORDER).status_code == 201


def test_renaming_a_vendor_credits_the_current_user(ledger):
    vendor = ledger.vendor()
    response = ledger.patch(
        f"/vendors/{vendor.id}",
        {"name": "Bilal", "locationId": ledger.location.id},
    )
    assert response.status_code == 200
    vendor.refresh_from_db()
    assert vendor.last_modified_by == ledger.user
    assert vendor.history.first().history_user == ledger.user


def test_refused_location_rename_keeps_its_users(
    ledger, item_location_factory
):
    item_location_factory(name="FGHS")
    path = f"/locations/{ledger.location.id}"
    response = ledger.patch(path, {"name": "FGHS", "users": []})
    assert response.status_code == 400
    location = ledger.get(path).json()
    assert location["name"] == "FGS"
    assert location["users"] == ["sara"]
