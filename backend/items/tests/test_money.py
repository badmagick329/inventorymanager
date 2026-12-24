import pytest
from items.tests.factories import (
    item_location_factory,
    order_factory,
    sale_factory,
    vendor_factory,
)
from items.models import Order, Sale
from items.tests.ledger import NEW_ORDER, NEW_SALE, ledger
from users.tests.factories import user_factory


@pytest.mark.parametrize(
    ("price", "quantity", "paid", "stored_price", "due"),
    [
        (19.99, 1, 0, 19.99, 19.99),
        (100 / 3, 3, 100, 33.33, 0),
        (100 / 3, 3, 0, 33.33, 99.99),
        (100 / 3, 3, 50, 33.33, 50),
        (200 / 3, 3, 0, 66.67, 200),
        (99.5, 10, 995, 99.5, 0),
    ],
)
def test_sale_amounts_are_stored_to_two_places(
    ledger, price, quantity, paid, stored_price, due
):
    order = ledger.order()
    form = {
        **NEW_SALE,
        "pricePerItem": price,
        "quantity": quantity,
        "amountPaid": paid,
    }
    created = ledger.post(f"/sales/{order.id}", form)
    assert created.status_code == 201, created.json()
    assert created.json()["pricePerItem"] == stored_price
    assert created.json()["debt"] == due

    sale = Sale.objects.get()
    edited = ledger.patch(
        f"/sales/detail/{sale.id}",
        {**form, "lastModified": created.json()["lastModified"]},
    )
    assert edited.status_code == 200, edited.json()
    assert edited.json()["debt"] == due


def test_item_prices_are_stored_to_two_places(ledger):
    response = ledger.post(
        f"/orders/{ledger.location.id}",
        {**NEW_ORDER, "pricePerItem": 19.99, "currentSalePrice": 100 / 3},
    )
    assert response.status_code == 201, response.json()
    assert response.json()["pricePerItem"] == 19.99
    assert response.json()["currentSalePrice"] == 33.33


def test_overpayment_is_refused(ledger):
    response = ledger.post(
        f"/sales/{ledger.order().id}",
        {**NEW_SALE, "pricePerItem": 100 / 3, "amountPaid": 100.01},
    )
    assert response.status_code == 400
    assert response.json() == {
        "amount_paid": [
            "Amount paid cannot be greater than 100.00 for this sale."
        ]
    }
    assert not Sale.objects.exists()


BAD_MONEY = [None, "abc", "5", [], {}, True, -1, 1e8, 1e300]


@pytest.mark.parametrize("value", BAD_MONEY)
@pytest.mark.parametrize(
    ("name", "error_key"),
    [("pricePerItem", "price_per_item"), ("amountPaid", "amount_paid")],
)
def test_bad_sale_amounts_are_field_errors(ledger, name, error_key, value):
    response = ledger.post(
        f"/sales/{ledger.order().id}", {**NEW_SALE, name: value}
    )
    assert response.status_code == 400
    assert list(response.json()) == [error_key]


@pytest.mark.parametrize("value", [*BAD_MONEY, 0, 0.001])
@pytest.mark.parametrize(
    ("name", "error_key"),
    [
        ("pricePerItem", "price_per_item"),
        ("currentSalePrice", "current_sale_price"),
    ],
)
def test_bad_item_amounts_are_field_errors(ledger, name, error_key, value):
    response = ledger.post(
        f"/orders/{ledger.location.id}", {**NEW_ORDER, name: value}
    )
    assert response.status_code == 400
    assert list(response.json()) == [error_key]


@pytest.mark.parametrize("value", [2.5, None, "3", True, []])
def test_quantity_must_be_a_whole_number(ledger, value):
    expected = {"quantity": ["Quantity must be a whole number."]}
    order = ledger.order()
    sale = ledger.sale(order, ledger.vendor())
    responses = [
        ledger.post(f"/sales/{order.id}", {**NEW_SALE, "quantity": value}),
        ledger.post(
            f"/orders/{ledger.location.id}", {**NEW_ORDER, "quantity": value}
        ),
        ledger.patch(
            f"/sales/detail/{sale.id}", ledger.sale_form(sale, quantity=value)
        ),
        ledger.patch(
            f"/orders/detail/{order.id}",
            ledger.order_form(order, quantity=value),
        ),
    ]
    for response in responses:
        assert response.status_code == 400
        assert response.json() == expected
    assert Order.objects.count() == Sale.objects.count() == 1


@pytest.mark.parametrize("value", [0, -1, 10**30])
def test_quantity_out_of_range_is_a_field_error(ledger, value):
    order = ledger.order()
    for path, form in (
        (f"/sales/{order.id}", NEW_SALE),
        (f"/orders/{ledger.location.id}", NEW_ORDER),
    ):
        response = ledger.post(path, {**form, "quantity": value})
        assert response.status_code == 400
        assert list(response.json()) == ["quantity"]


def test_missing_fields_are_field_errors(ledger):
    order = ledger.order()
    for path, form in (
        (f"/sales/{order.id}", NEW_SALE),
        (f"/orders/{ledger.location.id}", NEW_ORDER),
    ):
        for name in form.keys() - {"date"}:
            incomplete = {k: v for k, v in form.items() if k != name}
            response = ledger.post(path, incomplete)
            assert response.status_code == 400, (path, name)
