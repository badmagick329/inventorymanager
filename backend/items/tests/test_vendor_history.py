from consts import HistoryType as ht
from items.models import HistoricalVendor  # type: ignore
from items.tests.factories import item_location_factory, vendor_factory
from users.tests.factories import user_factory


def test_vendor_edits_create_historical_records(vendor_factory):
    vendor, item_location = vendor_factory("Test Vendor", "Test Item Location")
    assert vendor.history.count() == 1
    vendor.name = "New Vendor"
    vendor.save()
    assert vendor.history.count() == 2


def test_vendor_deletion_creates_historical_record(vendor_factory):
    vendor, item_location = vendor_factory("Test Vendor", "Test Item Location")
    assert vendor.history.count() == 1
    vendor.delete()
    history = HistoricalVendor.objects.all()
    assert history.count() == 2
    assert history.first().history_type == ht.EDIT
    assert history.first().deleted
    assert history.last().history_type == ht.CREATE


def test_vendor_history_has_correct_values(vendor_factory):
    vendor, item_location = vendor_factory("Test Vendor", "Test Item Location")
    vendor.name = "New Vendor"
    vendor.save()
    assert vendor.history.first().name == "New Vendor"
    assert vendor.history.last().name == "Test Vendor"
    assert vendor.history.last().history_type == ht.CREATE
    assert vendor.history.first().history_type == ht.EDIT


def test_vendor_history_tracks_for_multiple_entries(vendor_factory):
    vendor, item_location = vendor_factory("Test Vendor", "Test Item Location")
    vendor.name = "New Vendor"
    vendor.save()
    vendor2, item_location2 = vendor_factory(
        "Test Vendor2", "Test Item Location2"
    )
    vendor2.name = "New Vendor2"
    vendor2.save()
    history = HistoricalVendor.objects.all()
    assert history.count() == 4
    assert history[0].history_type == ht.EDIT
    assert history[1].history_type == ht.CREATE
    assert history[2].history_type == ht.EDIT
    assert history[3].history_type == ht.CREATE
    vendor2.delete()
    history = HistoricalVendor.objects.all()
    assert history.count() == 5
    assert history[0].history_type == ht.EDIT
    assert history[0].deleted


def test_vendor_history_has_user_information(vendor_factory, user_factory):
    vendor, item_location = vendor_factory("Test Vendor", "Test Item Location")
    user, _ = user_factory()
    vendor.name = "New Vendor"
    vendor.save(user=user)
    assert vendor.history.first().history_user == user
