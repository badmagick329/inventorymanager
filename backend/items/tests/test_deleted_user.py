from items.tests.factories import (
    item_location_factory,
    order_factory,
    sale_factory,
    vendor_factory,
)
from items.tests.ledger import ledger
from users.tests.factories import user_factory


def test_records_stay_readable_and_editable_after_their_editor_is_deleted(
    ledger, user_factory
):
    ali, _ = user_factory(username="ali")
    order = ledger.order(user=ali)
    vendor = ledger.vendor()
    sale = ledger.sale(order, vendor, user=ali)
    assert ledger.client.delete(f"/api/users/{ali.id}").status_code == 204

    items = ledger.get(f"/orders/{ledger.location.id}")
    item = ledger.get(f"/orders/detail/{order.id}")
    sales = ledger.get(f"/sales/{order.id}")
    detail = ledger.get(f"/sales/detail/{sale.id}")
    assert items.json()[0]["lastModifiedBy"] == "Deleted user"
    assert item.json()["lastModifiedBy"] == "Deleted user"
    assert sales.json()[0]["lastModifiedBy"] == "Deleted user"
    assert detail.json()["lastModifiedBy"] == "Deleted user"
    assert ledger.get("/vendors").status_code == 200

    response = ledger.patch(
        f"/orders/detail/{order.id}", ledger.order_form(order, name="Ink")
    )
    assert response.status_code == 200, response.json()
    assert response.json()["lastModifiedBy"] == "sara"
    response = ledger.patch(
        f"/sales/detail/{sale.id}", ledger.sale_form(sale, quantity=4)
    )
    assert response.status_code == 200, response.json()
    assert response.json()["lastModifiedBy"] == "sara"
    response = ledger.patch(
        f"/vendors/{vendor.id}",
        {"name": "Bilal", "locationId": ledger.location.id},
    )
    assert response.status_code == 200, response.json()


def test_history_names_a_deleted_user_who_only_appears_in_old_rows(
    ledger, user_factory
):
    ali, _ = user_factory(username="ali")
    order = ledger.order(user=ali)
    sale = ledger.sale(order, ledger.vendor(), user=ali)
    sale.debt = 0
    sale.save(user=ledger.user)
    ali.delete()

    response = ledger.get(f"/locations/history/{ledger.location.id}")

    assert response.status_code == 200
    item_history = response.json()["results"][0]
    for history in (item_history, item_history["sales"][0]):
        assert history["first"]["lastModifiedBy"] == "sara"
        assert history["last"]["lastModifiedBy"] == "Deleted user"
        changes = [
            change
            for delta in history["deltas"]
            for change in delta["changes"]
            if change["field"] == "lastModifiedBy"
        ]
        assert [
            (change["oldValue"], change["newValue"]) for change in changes
        ] == [("Deleted user", "sara")]
