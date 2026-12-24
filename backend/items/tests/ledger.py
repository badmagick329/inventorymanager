from decimal import Decimal

import pytest
from items.tests.factories import (
    item_location_factory,
    order_factory,
    sale_factory,
    vendor_factory,
)
from rest_framework.test import APIClient
from users.tests.factories import user_factory


class Ledger:
    def __init__(self, location, user, make_order, make_vendor, make_sale):
        self.location = location
        self.user = user
        self._make_order = make_order
        self._make_vendor = make_vendor
        self._make_sale = make_sale
        self.client = APIClient()
        self.client.force_authenticate(user=user)

    def order(self, name="Pens", **kwargs):
        kwargs.setdefault("user", self.user)
        return self._make_order(
            name=name, location=self.location, **kwargs
        )

    def vendor(self, name="Ali"):
        return self._make_vendor(name=name, location=self.location)[0]

    def sale(self, order, vendor, **kwargs):
        kwargs.setdefault("user", self.user)
        return self._make_sale(order=order, vendor=vendor, **kwargs)

    def get(self, path):
        return self.client.get(f"/api/items{path}")

    def post(self, path, data):
        return self.client.post(f"/api/items{path}", data, format="json")

    def patch(self, path, data):
        return self.client.patch(f"/api/items{path}", data, format="json")

    def delete(self, path):
        return self.client.delete(f"/api/items{path}")

    def order_form(self, order, **changes):
        loaded = self.get(f"/orders/detail/{order.id}").json()
        return {
            "name": loaded["name"],
            "date": loaded["date"],
            "pricePerItem": loaded["pricePerItem"],
            "quantity": loaded["quantity"],
            "currentSalePrice": loaded["currentSalePrice"],
            "lastModified": loaded["lastModified"],
            **changes,
        }

    def sale_form(self, sale, **changes):
        loaded = self.get(f"/sales/detail/{sale.id}").json()
        paid = loaded["pricePerItem"] * loaded["quantity"] - loaded["debt"]
        return {
            "vendor": loaded["vendor"],
            "date": loaded["date"],
            "pricePerItem": loaded["pricePerItem"],
            "quantity": loaded["quantity"],
            "amountPaid": paid,
            "lastModified": loaded["lastModified"],
            **changes,
        }


NEW_SALE = {
    "vendor": "Ali",
    "date": "2026-01-01",
    "quantity": 3,
    "pricePerItem": 50,
    "amountPaid": 0,
}
NEW_ORDER = {
    "name": "Pens",
    "date": "2026-01-01",
    "quantity": 3,
    "pricePerItem": 50,
    "currentSalePrice": 60,
}


@pytest.fixture
def ledger(
    user_factory,
    item_location_factory,
    order_factory,
    vendor_factory,
    sale_factory,
):
    user, _ = user_factory(username="sara", is_admin=True)
    return Ledger(
        item_location_factory(name="FGS", users=[user]),
        user,
        order_factory,
        vendor_factory,
        sale_factory,
    )
