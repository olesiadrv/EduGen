from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import GenerationViewSet

router = DefaultRouter()
router.register(r'', GenerationViewSet, basename='generation')

urlpatterns = [
    path('', include(router.urls)),
    # Extra manual routes for non-standard actions
    path('<uuid:pk>/status/', GenerationViewSet.as_view({'get': 'session_status'}), name='generation-status'),
    path('<uuid:pk>/result/', GenerationViewSet.as_view({'get': 'result'}), name='generation-result'),
    path('', GenerationViewSet.as_view({'post': 'create', 'get': 'list'}), name='generation-list'),
]
