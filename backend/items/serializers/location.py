from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.utils import IntegrityError
from items.models import ItemLocation
from rest_framework import serializers
from users.models import UserAccount
from utils.errors import ErrorHandler, ValidationErrorWithMessage


class ItemLocationSerializer(serializers.ModelSerializer):
    users = serializers.SlugRelatedField(
        many=True, slug_field="username", queryset=UserAccount.objects.all()
    )

    class Meta:  # type: ignore
        model = ItemLocation
        fields = ["id", "name", "users"]

    def create(self, validated_data) -> ItemLocation:
        return self._save(
            ItemLocation(name=validated_data["name"]),
            validated_data.get("users", []),
        )

    def update(self, instance, validated_data):
        instance.name = validated_data.get("name", instance.name).strip()
        return self._save(instance, validated_data["users"])

    def _save(self, location: ItemLocation, usernames) -> ItemLocation:
        try:
            with transaction.atomic():
                location.save()
                location.users.set(
                    UserAccount.objects.filter(username__in=usernames)
                )
                location.full_clean()
        except IntegrityError as e:
            raise ErrorHandler(e).error
        except ValidationError as e:
            raise ValidationErrorWithMessage(e.message_dict)
        return location

    def to_internal_value(self, data):
        if hasattr(data, "_mutable"):
            data._mutable = True
        if "users" in data:
            match data["users"]:
                case str():
                    data["users"] = [
                        user.strip()
                        for user in data["users"].split(",")
                        if user.strip()
                    ]
                case list():
                    data["users"] = [
                        user.strip() for user in data["users"] if user.strip()
                    ]
                case _:
                    pass
        else:
            raise ValidationErrorWithMessage(
                {"users": "This field is required."}
            )

        if "name" in data:
            data["name"] = data["name"].strip()
        if hasattr(data, "_mutable"):
            data._mutable = False
        return data

    def to_representation(self, instance):
        return {
            "id": instance.id,
            "name": instance.name,
            "users": [user.username for user in instance.users.all()],
            "spendings": instance.spendings,
            "revenue": instance.revenue,
            "profit": instance.profit,
            "debt": instance.debt,
        }
