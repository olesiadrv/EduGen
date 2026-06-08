"""
EduGen URL Configuration
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView


urlpatterns = [
    # Admin
    path('admin/', admin.site.urls),

    # Health check
    path('api/health/', include('apps.users.urls_health')),

    # Authentication
    path('api/auth/', include('apps.users.urls')),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # Documents
    path('api/documents/', include('apps.documents.urls')),

    # Workspaces (separate to avoid URL conflicts with DocumentViewSet actions)
    path('api/workspaces/', include('apps.documents.workspace_urls')),


    # Generation
    path('api/generate/', include('apps.generation.urls')),

    # Exports
    path('api/export/', include('apps.exports.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
