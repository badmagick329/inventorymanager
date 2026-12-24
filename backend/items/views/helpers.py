from items.models import ItemLocation, Order, Sale, Vendor
from items.serializers.values import timestamp
from users.models import UserAccount
from utils.responses import APIResponses


def forbidden_if_location_invisible(
    location: ItemLocation, user: UserAccount
):
    if not location.is_visible_to(user):
        return APIResponses.forbidden_location()
    return None


def forbidden_if_order_invisible(
    order: Order,
    user: UserAccount,
    use_location_message: bool = False,
):
    if not order.is_visible_to(user):
        if use_location_message:
            return APIResponses.forbidden_location()
        return APIResponses.forbidden_order()
    return None


def forbidden_if_vendor_invisible(vendor: Vendor, user: UserAccount):
    return forbidden_if_location_invisible(vendor.location, user)


def refuse_stale_edit(record: Order | Sale, data):
    loaded = data.get("lastModified")
    if loaded is None:
        return APIResponses.bad_request(
            {"lastModified": ["This field is required."]}
        )
    if loaded != timestamp(record.last_modified):
        return APIResponses.conflict(
            {
                "errors": [
                    "Someone else changed this record after you opened it. "
                    "Close this form and open it again."
                ]
            }
        )
    return None
