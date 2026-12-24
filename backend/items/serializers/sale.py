from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db.utils import IntegrityError
from items.models import Sale, Vendor
from items.serializers.values import (
    amount_due,
    parse_money,
    parse_name,
    parse_quantity,
    timestamp,
    to_money,
    username_of,
)
from rest_framework import serializers
from users.models import UserAccount
from utils.errors import ErrorHandler, ValidationErrorWithMessage


def save_sale(sale: Sale, user: UserAccount) -> Sale:
    try:
        sale.save(user=user)
    except ValidationError as e:
        raise ValidationErrorWithMessage(e.message_dict)
    except IntegrityError as e:
        raise ErrorHandler(e).error
    return sale


class SaleSerializer(serializers.BaseSerializer):
    def create(self, validated_data):
        order = self.context["order"]
        user = validated_data["user"]
        sale = Sale(
            order=order,
            vendor=self._get_vendor(order.location, user),
            date=validated_data["date"],
            quantity=validated_data["quantity"],
            price_per_item=validated_data["pricePerItem"],
            debt=validated_data["debt"],
        )
        return save_sale(sale, user)

    def update(self, instance, validated_data):
        user = validated_data["user"]
        instance.date = validated_data["date"]
        instance.price_per_item = validated_data["pricePerItem"]
        instance.quantity = validated_data["quantity"]
        instance.debt = validated_data["debt"]
        if validated_data["vendor"].lower() != instance.vendor.name.lower():
            instance.vendor = self._get_vendor(instance.order.location, user)
        return save_sale(instance, user)

    def to_internal_value(self, data):
        price_per_item = parse_money(
            data, "pricePerItem", "price_per_item", "Price", Decimal("0.01")
        )
        quantity = parse_quantity(data)
        amount_paid = parse_money(
            data, "amountPaid", "amount_paid", "Amount paid", Decimal("0")
        )

        return {
            "date": data.get("date") or None,
            "pricePerItem": to_money(price_per_item),
            "quantity": quantity,
            "debt": amount_due(price_per_item, quantity, amount_paid),
            "vendor": parse_name(
                data, "vendor", "Vendor name cannot be empty"
            ),
        }

    def _get_vendor(self, location, user):
        vendor_name = self.validated_data.get("vendor")
        vendor = (
            location.vendors.select_for_update()
            .filter(name__iexact=vendor_name)
            .first()
        )
        if vendor and vendor.deleted:
            vendor.deleted = False
            try:
                vendor.save(user=user)
            except IntegrityError as e:
                raise ErrorHandler(e).error
            except ValidationError as e:
                raise ValidationErrorWithMessage(e.message_dict)
        if not vendor:
            vendor = Vendor(name=vendor_name, location=location)
            try:
                vendor.save(user=user)
            except IntegrityError as e:
                raise ErrorHandler(e).error
            except ValidationError as e:
                raise ValidationErrorWithMessage(e.message_dict)
        return vendor

    def to_representation(self, instance):
        date_repr = (
            instance.date.strftime("%Y-%m-%d") if instance.date else None
        )

        return {
            "id": instance.id,
            "order": instance.order.name,
            "vendor": instance.vendor.name,
            "date": date_repr,
            "location": instance.order.location.name,
            "pricePerItem": instance.price_per_item,
            "quantity": instance.quantity,
            "cost": instance.cost(),
            "debt": instance.debt,
            "created": timestamp(instance.created_at),
            "lastModifiedBy": username_of(instance.last_modified_by),
            "lastModified": timestamp(instance.last_modified),
        }


class DeletedItemPaymentSerializer(SaleSerializer):
    allowed_fields = {"amountPaid", "lastModified"}

    def update(self, instance, validated_data):
        instance.debt = validated_data["debt"]
        return save_sale(instance, validated_data["user"])

    def to_internal_value(self, data):
        if refused := set(data) - self.allowed_fields:
            raise ValidationErrorWithMessage(
                {
                    field: [
                        "Only the amount paid can be changed, "
                        "because the item is deleted."
                    ]
                    for field in sorted(refused)
                }
            )
        amount_paid = parse_money(
            data, "amountPaid", "amount_paid", "Amount paid", Decimal("0")
        )
        return {
            "debt": amount_due(
                self.instance.price_per_item,
                self.instance.quantity,
                amount_paid,
            )
        }
