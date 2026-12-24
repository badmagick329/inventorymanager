from django.db import transaction
from django.shortcuts import get_object_or_404
from items.models import Order, Sale
from items.serializers.sale import (
    DeletedItemPaymentSerializer,
    SaleSerializer,
)
from items.views.helpers import (
    forbidden_if_order_invisible,
    refuse_stale_edit,
)
from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.views import APIView
from users.models import UserAccount
from utils.responses import APIResponses


class SaleDetail(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request, sale_id: int):
        user = request.user
        assert isinstance(user, UserAccount)
        sale = get_object_or_404(Sale, id=sale_id, deleted=False)
        if forbidden_response := forbidden_if_order_invisible(
            sale.order, user
        ):
            return forbidden_response

        serializer = SaleSerializer(sale)
        return APIResponses.ok(serializer.data)

    def patch(self, request: Request, sale_id: int):
        user = request.user
        assert isinstance(user, UserAccount)
        with transaction.atomic():
            sale = get_object_or_404(Sale, id=sale_id, deleted=False)
            order = Order.objects.select_for_update().get(id=sale.order_id)
            sale = get_object_or_404(Sale, id=sale_id, deleted=False)
            sale.order = order
            if forbidden_response := forbidden_if_order_invisible(order, user):
                return forbidden_response
            if stale_response := refuse_stale_edit(sale, request.data):
                return stale_response
            serializer_class = (
                DeletedItemPaymentSerializer
                if order.deleted
                else SaleSerializer
            )
            serializer = serializer_class(sale, data=request.data)
            serializer.is_valid(raise_exception=True)
            serializer.save(user=user)
            return APIResponses.ok(serializer.data)

    def delete(self, request: Request, sale_id: int):
        user = request.user
        assert isinstance(user, UserAccount)
        with transaction.atomic():
            sale = get_object_or_404(Sale, id=sale_id, deleted=False)
            order = get_object_or_404(
                Order.objects.select_for_update(), id=sale.order_id, deleted=False
            )
            sale = get_object_or_404(Sale, id=sale_id, deleted=False)
            sale.order = order
            if forbidden_response := forbidden_if_order_invisible(order, user):
                return forbidden_response
            sale.mark_as_deleted(user)
            return APIResponses.deleted()


class SaleList(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request: Request, order_id: int):
        user = request.user
        assert isinstance(user, UserAccount)
        order = get_object_or_404(Order, id=order_id, deleted=False)
        if forbidden_response := forbidden_if_order_invisible(
            order, user, use_location_message=True
        ):
            return forbidden_response
        sales = Sale.objects.filter(
            order=order, deleted=False
        ).select_related("order__location", "vendor", "last_modified_by")
        serializer = SaleSerializer(sales, many=True)
        return APIResponses.ok(serializer.data)

    def post(self, request: Request, order_id: int):
        user = request.user
        assert isinstance(user, UserAccount)
        with transaction.atomic():
            order = get_object_or_404(
                Order.objects.select_for_update(), id=order_id, deleted=False
            )
            if forbidden_response := forbidden_if_order_invisible(order, user):
                return forbidden_response

            serializer = SaleSerializer(
                data=request.data, context={"order": order}
            )
            serializer.is_valid(raise_exception=True)
            serializer.save(user=user)
            return APIResponses.created(serializer.data)
