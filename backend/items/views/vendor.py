from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from items.models import ItemLocation, Sale, Vendor
from items.serializers.vendor import VendorSerializer
from items.views.helpers import (
    forbidden_if_location_invisible,
    forbidden_if_vendor_invisible,
)
from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.views import APIView
from users.models import UserAccount
from utils.errors import ValidationErrorWithMessage
from utils.responses import APIResponses


def serialized_with_amount_due(vendor: Vendor):
    return VendorSerializer(
        Vendor.with_amount_due().get(id=vendor.id)
    ).data


class VendorList(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request):
        params = request.GET
        user = request.user
        assert isinstance(user, UserAccount)

        try:
            order_id = int(params.get("order_id", ""))
        except ValueError:
            order_id = None

        vendors = Vendor.with_amount_due(order_id)
        if not user.is_admin:
            vendors = vendors.filter(
                location__in=ItemLocation.objects.filter(users=user)
            )
        if location_id := params.get("location_id"):
            location = get_object_or_404(ItemLocation, id=location_id)
            if forbidden_response := forbidden_if_location_invisible(
                location, user
            ):
                return forbidden_response
            vendors = vendors.filter(location=location)
        if order_id:
            vendors = vendors.filter(
                id__in=Sale.objects.filter(
                    order_id=order_id, deleted=False
                ).values("vendor_id")
            )
        else:
            vendors = vendors.filter(Q(deleted=False) | Q(debt__gt=0))

        return APIResponses.ok(VendorSerializer(vendors, many=True).data)

    def post(self, request: Request):
        user = request.user
        assert isinstance(user, UserAccount)
        initial_data = {
            **request.data,
            "user": user,
        }
        try:
            serializer = VendorSerializer(data=initial_data)
            serializer.is_valid(raise_exception=True)
            vendor = serializer.save()
            return APIResponses.created(serialized_with_amount_due(vendor))
        except ValidationErrorWithMessage as e:
            raise ValidationErrorWithMessage(e.message_dict)


class VendorDetail(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request: Request, vendor_id: int):
        user = request.user
        assert isinstance(user, UserAccount)
        with transaction.atomic():
            vendor = get_object_or_404(
                Vendor.objects.select_for_update(), id=vendor_id, deleted=False
            )
            if forbidden_response := forbidden_if_vendor_invisible(
                vendor, user
            ):
                return forbidden_response
            try:
                vendor.mark_as_deleted(user)
            except ValidationError as e:
                raise ValidationErrorWithMessage(e.message_dict)
        return APIResponses.deleted()

    def patch(self, request: Request, vendor_id: int):
        user = request.user
        assert isinstance(user, UserAccount)
        vendor = get_object_or_404(Vendor, id=vendor_id, deleted=False)
        if forbidden_response := forbidden_if_vendor_invisible(vendor, user):
            return forbidden_response
        initial_data = {
            **request.data,
            "user": user,
        }
        try:
            serializer = VendorSerializer(
                vendor, data=initial_data, partial=True
            )
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return APIResponses.ok(serialized_with_amount_due(vendor))
        except ValidationErrorWithMessage as e:
            raise ValidationErrorWithMessage(e.message_dict)
