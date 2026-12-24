from backend.health import HealthView
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health", HealthView.as_view(), name="health"),
    path("api/users", include("users.urls")),
    path("api/items", include("items.urls")),
]
