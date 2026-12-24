from django.db import migrations

DROP_INDEX = "DROP INDEX unique_case_insensitive_name;"
CREATE_INDEX = (
    "CREATE UNIQUE INDEX unique_case_insensitive_name ON items_order "
    "(LOWER(name), location_id, date, price_per_item, quantity)"
)


class Migration(migrations.Migration):

    dependencies = [
        ("items", "0024_vendor_deleted"),
    ]

    operations = [
        migrations.RunSQL(
            sql=[DROP_INDEX, f"{CREATE_INDEX} WHERE NOT deleted;"],
            reverse_sql=[DROP_INDEX, f"{CREATE_INDEX};"],
        ),
    ]
