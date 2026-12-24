from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import DecimalField, F, OuterRef, Q, Subquery, Sum
from django.db.models.functions import Coalesce, Lower
from django.utils import timezone
from items.base_model import ModelWithLastModified
from simple_history.models import HistoricalRecords
from users.models import UserAccount


MONEY_TOTAL = DecimalField(max_digits=30, decimal_places=2)


def total_per_location(queryset, location_path: str, expression):
    totals = (
        queryset.filter(**{location_path: OuterRef("pk")})
        .order_by()
        .values(location_path)
        .annotate(total=Sum(expression, output_field=MONEY_TOTAL))
        .values("total")
    )
    return Coalesce(Subquery(totals), Decimal("0"), output_field=MONEY_TOTAL)


def total_due(sales) -> Decimal:
    totals = sales.filter(deleted=False).aggregate(total=Sum("debt"))
    return totals["total"] or Decimal("0")


def refuse_deletion_while_owed(amount_due: Decimal, record: str):
    if amount_due > 0:
        amount = f"{amount_due:,.2f}".removesuffix(".00")
        raise ValidationError(
            {
                "errors": [
                    f"Rs {amount} is still due on this {record}. "
                    "Record the payment before deleting it."
                ]
            }
        )


class ItemLocation(models.Model):
    id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=100)
    users = models.ManyToManyField(
        "users.UserAccount", related_name="item_locations"
    )

    def __str__(self):
        usernames = [user.username for user in self.users.all()]
        return f"ItemLocation<(id={self.id}, name={self.name}, users={usernames})>"

    def is_visible_to(self, user):
        return user.is_admin or self.users.filter(id=user.id).exists()

    @classmethod
    def with_totals(cls):
        active_orders = Order.objects.filter(deleted=False)
        active_sales = Sale.objects.filter(deleted=False)
        sales_of_active_orders = active_sales.filter(order__deleted=False)
        revenue = F("price_per_item") * F("quantity") - F("debt")
        return cls.objects.annotate(
            spendings=total_per_location(
                active_orders,
                "location",
                F("price_per_item") * F("quantity"),
            ),
            revenue=total_per_location(
                sales_of_active_orders, "order__location", revenue
            ),
            profit=total_per_location(
                sales_of_active_orders,
                "order__location",
                revenue - F("order__price_per_item") * F("quantity"),
            ),
            debt=total_per_location(
                active_sales, "order__location", F("debt")
            ),
        ).prefetch_related("users")

    class Meta:  # type: ignore
        ordering = ["id"]
        verbose_name = "Location"
        constraints = [
            models.UniqueConstraint(
                Lower("name"),
                name="unique_item_location_name",
                violation_error_message="Name must be unique.",
            ),
            models.CheckConstraint(
                name="non_empty_item_location_name",
                check=~models.Q(name=""),
                violation_error_message="Name cannot be empty.",
            ),
        ]


class Vendor(ModelWithLastModified):
    id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=100)
    location = models.ForeignKey(
        "items.ItemLocation", on_delete=models.CASCADE, related_name="vendors"
    )
    last_modified_by = models.ForeignKey(
        "users.UserAccount",
        on_delete=models.SET_NULL,
        null=True,
        related_name="vendors",
    )
    deleted = models.BooleanField(default=False)
    history = HistoricalRecords()

    class Meta:  # type: ignore
        ordering = ["id"]
        verbose_name = "Vendor"
        constraints = [
            # NOTE: LOWER(name), location_id uniqueness being enforced by
            # manual migration (0021)
            # unique_case_insensitive_vendor_name
            models.CheckConstraint(
                name="non_empty_vendor_name", check=~models.Q(name="")
            ),
        ]

    def is_changed(self) -> bool:
        if not hasattr(self, "_loaded_values"):
            return True
        loaded_fields = ["name", "location_id", "deleted"]
        instance_values = [self.name, self.location_id, self.deleted]

        return instance_values != [self._loaded_values[field] for field in loaded_fields]  # type: ignore

    def save(self, *args, **kwargs):
        kwargs = super().set_last_modified_by(**kwargs)
        self.full_clean()
        super().save(*args, **kwargs)

    def mark_as_deleted(self, user: UserAccount):
        return self.delete(user=user)

    def delete(self, *args, **kwargs):
        user = kwargs.pop("user", None)
        refuse_deletion_while_owed(self.amount_due(), "vendor")
        self.deleted = True
        if user:
            self.save(user=user)
        else:
            self.save()
        return self.id

    def amount_due(self) -> Decimal:
        return total_due(self.sales.all())  # type: ignore

    @classmethod
    def with_amount_due(cls, order_id: int | None = None):
        counted_sales = Q(sales__deleted=False)
        if order_id:
            counted_sales &= Q(sales__order_id=order_id)
        return cls.objects.select_related("location").annotate(
            debt=Coalesce(
                Sum("sales__debt", filter=counted_sales),
                Decimal("0"),
                output_field=MONEY_TOTAL,
            )
        )

    def __str__(self):
        username = (
            self.last_modified_by.username if self.last_modified_by else "None"
        )
        return (
            f"Vendor<(id={self.id}, name={self.name}, "
            f"location={self.location.name}, "
            f"last_modified_by={username})>"
        )

    def is_visible_to(self, user):
        return user.is_admin or self.location.users.filter(id=user.id).exists()


class Order(ModelWithLastModified):
    id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=100)
    date = models.DateField(blank=True, null=True)
    location = models.ForeignKey(
        "items.ItemLocation", on_delete=models.CASCADE, related_name="orders"
    )
    price_per_item = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.IntegerField()
    current_sale_price = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)
    deleted = models.BooleanField(default=False)
    last_modified_by = models.ForeignKey(
        "users.UserAccount",
        on_delete=models.SET_NULL,
        null=True,
        related_name="orders",
    )
    last_modified = models.DateTimeField(auto_now=True)
    history = HistoricalRecords()

    class Meta:  # type: ignore
        ordering = ["id"]
        verbose_name = "Order"
        constraints = [
            models.CheckConstraint(
                name="non_empty_order_name",
                check=~models.Q(name=""),
                violation_error_message="Name cannot be empty.",
            ),
            models.CheckConstraint(
                name="positive_order_price",
                check=models.Q(price_per_item__gt=0),
                violation_error_message="Price must be greater than 0.",
            ),
            models.CheckConstraint(
                name="positive_order_quantity",
                check=models.Q(quantity__gt=0),
                violation_error_message="Quantity must be greater than 0.",
            ),
            models.CheckConstraint(
                name="positive_order_current_sale_price",
                check=models.Q(current_sale_price__gt=0),
                violation_error_message="Current sale price must be greater than 0.",
            ),
        ]

    def is_changed(self) -> bool:
        if not hasattr(self, "_loaded_values"):
            return True
        loaded_fields = [
            "name",
            "date",
            "location_id",
            "price_per_item",
            "quantity",
            "current_sale_price",
            "deleted",
            "created_at",
            "last_modified_by_id",
            "last_modified",
        ]
        instance_values = [
            self.name,
            self.date,
            self.location_id,
            self.price_per_item,
            self.quantity,
            self.current_sale_price,
            self.deleted,
            self.created_at,
            self.last_modified_by_id,
            self.last_modified,
        ]

        return instance_values != [self._loaded_values[field] for field in loaded_fields]  # type: ignore

    @property
    def total_price(self):
        return self.price_per_item * self.quantity

    def save(self, *args, **kwargs):
        if not self.is_changed():
            return
        kwargs = super().set_last_modified_by(**kwargs)
        self.full_clean()
        super().save(*args, **kwargs)

    def mark_as_deleted(self, user: UserAccount):
        refuse_deletion_while_owed(self.amount_due(), "item")
        self.deleted = True
        self.save(user=user)
        return self.id

    def amount_due(self) -> Decimal:
        return total_due(self.sales.all())  # type: ignore

    def sold_quantity(self, exclude_sale_id: int | None = None):
        sales = self.sales.filter(deleted=False)  # type: ignore
        if exclude_sale_id:
            sales = sales.exclude(id=exclude_sale_id)
        return sales.aggregate(total=Sum("quantity"))["total"] or 0

    def clean(self):
        super().clean()
        if self.pk and self.quantity < self.sold_quantity():
            raise ValidationError(
                {
                    "quantity": (
                        "Quantity cannot be less than the number of items "
                        "already sold."
                    )
                }
            )

    def is_visible_to(self, user):
        return user.is_admin or self.location.users.filter(id=user.id).exists()

    def __str__(self):
        date_str = self.date.strftime("%Y-%m-%d") if self.date else "None"
        username = (
            self.last_modified_by.username if self.last_modified_by else "None"
        )
        return (
            f"Order<(id={self.id}, name={self.name}, "
            f"date={date_str}, "
            f"location={self.location.name}, "
            f"price_per_item={self.price_per_item}, "
            f"quantity={self.quantity}, "
            f"current_sale_price={self.current_sale_price}, "
            f"deleted={self.deleted}, "
            f"created_at={self.created_at}, "
            f"last_modified_by={username}, "
            f"last_modified={self.last_modified})>"
        )


class Sale(ModelWithLastModified):
    id = models.AutoField(primary_key=True)
    order = models.ForeignKey(
        "items.Order", on_delete=models.CASCADE, related_name="sales"
    )
    vendor = models.ForeignKey(
        "items.Vendor", on_delete=models.CASCADE, related_name="sales"
    )
    date = models.DateField(blank=True, null=True)
    quantity = models.IntegerField()
    price_per_item = models.DecimalField(max_digits=10, decimal_places=2)
    debt = models.DecimalField(
        max_digits=10, decimal_places=2, blank=True, null=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    deleted = models.BooleanField(default=False)
    last_modified_by = models.ForeignKey(
        "users.UserAccount",
        on_delete=models.SET_NULL,
        null=True,
        related_name="sales",
    )
    last_modified = models.DateTimeField(auto_now=True)
    history = HistoricalRecords()

    class Meta:  # type: ignore
        ordering = ["id"]
        verbose_name = "Sale"
        constraints = [
            models.CheckConstraint(
                name="positive_sale_quantity",
                check=models.Q(quantity__gt=0),
                violation_error_message="Quantity must be greater than 0.",
            ),
            models.CheckConstraint(
                name="positive_sale_price",
                check=models.Q(price_per_item__gt=0),
                violation_error_message="Price must be greater than 0.",
            ),
            models.CheckConstraint(
                name="positive_sale_debt",
                check=models.Q(debt__gte=0),
                violation_error_message="Amount paid cannot be greater than potential revenue for this sale. Try adjusting the sale price or quantity.",
            ),
        ]

    def is_changed(self) -> bool:
        if not hasattr(self, "_loaded_values"):
            return True
        loaded_fields = [
            "order_id",
            "vendor_id",
            "date",
            "quantity",
            "price_per_item",
            "debt",
            "deleted",
            "created_at",
            "last_modified_by_id",
        ]
        instance_values = [
            self.order_id,
            self.vendor_id,
            self.date,
            self.quantity,
            self.price_per_item,
            self.debt,
            self.deleted,
            self.created_at,
            self.last_modified_by_id,
        ]

        return instance_values != [self._loaded_values[field] for field in loaded_fields]  # type: ignore

    def save(self, *args, **kwargs):
        if not self.is_changed():
            return
        kwargs = super().set_last_modified_by(**kwargs)
        self.full_clean()
        super().save(*args, **kwargs)
        if self.order.deleted:
            return
        self.order.last_modified = self.last_modified
        self.order.last_modified_by = self.last_modified_by
        if not self.deleted:
            self.order.current_sale_price = self.price_per_item
        self.order.save()

    def mark_as_deleted(self, user: UserAccount):
        self.deleted = True
        self.save(user=user)
        return self.id

    def delete(self, *args, **kwargs):
        user = kwargs.pop("user", None)
        self.order.last_modified = timezone.now()
        if user:
            self.order.last_modified_by = user
        self.order.save()
        return super().delete(*args, **kwargs)

    def full_clean(self, *args, **kwargs):
        if self.debt is None:
            self.debt = self.price_per_item * self.quantity
        if self.debt > self.potential_revenue():
            raise ValidationError(
                {
                    "amount_paid": (
                        f"Amount paid cannot be greater "
                        f"than {self.potential_revenue()} for this sale."
                    )
                }
            )
        super().full_clean(*args, **kwargs)
        if self.deleted or not self.order_id:
            return
        sold_quantity = self.order.sold_quantity(exclude_sale_id=self.pk)
        if sold_quantity + self.quantity > self.order.quantity:
            raise ValidationError(
                {
                    "quantity": (
                        "Sale quantity cannot exceed the remaining stock."
                    )
                }
            )

    def cost(self):
        return self.order.price_per_item * self.quantity

    def revenue(self):
        return (self.price_per_item * self.quantity) - self.debt

    def potential_revenue(self):
        return self.price_per_item * self.quantity

    def profit(self):
        return self.revenue() - self.cost()

    def profit_per_item(self):
        return (self.revenue() - self.cost()) / self.quantity

    def potential_profit(self):
        return self.potential_revenue() - self.cost()

    def potential_profit_per_item(self):
        return (self.potential_revenue() - self.cost()) / self.quantity

    def amount_paid(self):
        return self.potential_revenue() - self.debt

    def __str__(self):
        if isinstance(self.date, str):
            date_str = self.date
        else:
            date_str = self.date.strftime("%Y-%m-%d") if self.date else None
        username = (
            self.last_modified_by.username if self.last_modified_by else None
        )
        return (
            f"Sale<(id={self.id}, order={self.order.name}, "
            f"vendor={self.vendor.name}, "
            f"date={date_str}, "
            f"quantity={self.quantity}, "
            f"price_per_item={self.price_per_item}, "
            f"debt={self.debt}, "
            f"deleted={self.deleted}, "
            f"created_at={self.created_at}, "
            f"last_modified_by={username}, "
            f"last_modified={self.last_modified})>"
        )
