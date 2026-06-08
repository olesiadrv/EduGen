"""
Documents URL configuration — explicit patterns to avoid DRF router issues with empty prefix.
"""
from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import DocumentViewSet, WorkspaceViewSet

# Workspace router (full CRUD at /api/workspaces/)
# -- kept here for reference, actually mounted via workspace_urls.py

# DocumentViewSet — create the view_as_view callables directly
document_list = DocumentViewSet.as_view({'get': 'list'})
document_detail = DocumentViewSet.as_view({'get': 'retrieve', 'delete': 'destroy'})
document_upload = DocumentViewSet.as_view({'post': 'upload'})
document_from_url = DocumentViewSet.as_view({'post': 'from_url'})
document_status = DocumentViewSet.as_view({'get': 'document_status'})
document_chunks = DocumentViewSet.as_view({'get': 'chunks'})

urlpatterns = [
    # List all documents
    path('', document_list, name='document-list'),
    # Upload a file
    path('upload/', document_upload, name='document-upload'),
    # From URL
    path('from-url/', document_from_url, name='document-from-url'),
    # Detail / delete
    path('<uuid:pk>/', document_detail, name='document-detail'),
    # Status polling
    path('<uuid:pk>/status/', document_status, name='document-status'),
    # Chunks
    path('<uuid:pk>/chunks/', document_chunks, name='document-chunks'),
]
