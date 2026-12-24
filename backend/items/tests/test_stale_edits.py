import re

import pytest
from items.tests.factories import (
    item_location_factory,
    order_factory,
    sale_factory,
    vendor_factory,
)
from items.tests.ledger import ledger
from users.tests.factories import user_factory

STALE = {
    "errors": [
        "Someone else changed this record after you opened it. "
        "Close this form and open it again."
    ]
}
TIMESTAMP = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}\+00:00")


@pytest.fixture
def sold(ledger):
    order = ledger.order()
    return ledger, order, ledger.sale(order, ledger.vendor())


def test_stale_sale_edit_does_not_undo_a_payment(sold):
    ledger, _, sale = sold
    path = f"/sales/detail/{sale.id}"
    opened_earlier = ledger.sale_form(sale, date="2026-02-02")
    paid = ledger.patch(path, ledger.sale_form(sale, amountPaid=300))
    assert paid.status_code == 200, paid.json()

    response = ledger.patch(path, opened_earlier)

    assert response.status_code == 409
    assert response.json() == STALE
    assert ledger.get(path).json() == paid.json()


def test_stale_item_edit_is_refused(sold):
    ledger, order, _ = sold
    path = f"/orders/detail/{order.id}"
    opened_earlier = ledger.order_form(order, quantity=20)
    saved = ledger.patch(path, ledger.order_form(order, name="Ink"))
    assert saved.status_code == 200, saved.json()

    response = ledger.patch(path, opened_earlier)

    assert response.status_code == 409
    assert response.json() == STALE
    assert ledger.get(path).json() == saved.json()


def test_edits_require_last_modified(sold):
    ledger, order, sale = sold
    for path, form in (
        (f"/orders/detail/{order.id}", ledger.order_form(order)),
        (f"/sales/detail/{sale.id}", ledger.sale_form(sale)),
    ):
        del form["lastModified"]
        response = ledger.patch(path, form)
        assert response.status_code == 400
        assert response.json() == {
            "lastModified": ["This field is required."]
        }


def test_consecutive_edits_can_use_the_returned_last_modified(sold):
    ledger, order, sale = sold
    for path, load_form, record, quantities in (
        (f"/sales/detail/{sale.id}", ledger.sale_form, sale, (6, 7)),
        (f"/orders/detail/{order.id}", ledger.order_form, order, (8, 9)),
    ):
        form = load_form(record)
        for quantity in quantities:
            response = ledger.patch(path, {**form, "quantity": quantity})
            assert response.status_code == 200, response.json()
            form["lastModified"] = response.json()["lastModified"]


def test_timestamps_are_utc_with_offset_and_microseconds(sold):
    ledger, order, sale = sold
    ledger.patch(f"/sales/detail/{sale.id}", ledger.sale_form(sale, quantity=1))
    history = ledger.get(f"/locations/history/{ledger.location.id}").json()[
        "results"
    ][0]
    records = [
        ledger.get(f"/orders/detail/{order.id}").json(),
        ledger.get(f"/sales/detail/{sale.id}").json(),
        history["first"],
        history["last"],
        history["sales"][0]["first"],
        history["sales"][0]["last"],
    ]
    values = [
        record[key] for record in records for key in ("created", "lastModified")
    ]
    values += [
        delta["lastModified"]
        for source in (history, history["sales"][0])
        for delta in source["deltas"]
    ]
    assert len(values) > len(records) * 2
    for value in values:
        assert TIMESTAMP.fullmatch(value), value
