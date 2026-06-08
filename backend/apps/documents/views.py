"""
Documents app views — Upload, Status, List, Detail, Delete, Workspaces
"""
import logging
from django.shortcuts import get_object_or_404
from rest_framework import status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from .models import Document, Workspace
from .serializers import (
    DocumentSerializer, DocumentUploadSerializer,
    DocumentStatusSerializer, DocumentChunkSerializer,
    WorkspaceSerializer, WorkspaceDetailSerializer,
)
from .tasks import process_document_task

logger = logging.getLogger(__name__)


class WorkspaceViewSet(ModelViewSet):
    """
    CRUD for Workspaces (Rooms).

    GET    /api/workspaces/        — List user's workspaces (with aggregates)
    POST   /api/workspaces/        — Create workspace
    GET    /api/workspaces/{id}/   — Workspace detail (docs + sessions)
    PATCH  /api/workspaces/{id}/   — Rename workspace
    DELETE /api/workspaces/{id}/   — Delete workspace (docs become standalone)
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Workspace.objects.filter(user=self.request.user)

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return WorkspaceDetailSerializer
        return WorkspaceSerializer

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class DocumentViewSet(ModelViewSet):
    """
    ViewSet for Document CRUD + special actions.

    Endpoints:
    - POST   /api/documents/upload/     — Upload file (accepts workspace_id)
    - POST   /api/documents/from-url/   — From URL  (accepts workspace_id)
    - GET    /api/documents/            — List user's documents
    - GET    /api/documents/{id}/       — Document detail
    - DELETE /api/documents/{id}/       — Delete document
    - GET    /api/documents/{id}/status/ — Processing status (polling)
    - GET    /api/documents/{id}/chunks/ — List chunks
    """
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = DocumentSerializer

    def get_queryset(self):
        qs = Document.objects.filter(user=self.request.user)
        workspace_id = self.request.query_params.get('workspace_id')
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs

    def _resolve_workspace(self, request, data):
        """Return a Workspace or None based on request data."""
        workspace_id = data.get('workspace_id')
        if workspace_id:
            return get_object_or_404(Workspace, id=workspace_id, user=request.user)
        return None

    @action(detail=False, methods=['post'], parser_classes=[MultiPartParser, FormParser])
    def upload(self, request):
        """Upload file (PDF, DOCX, TXT). Optional: workspace_id"""
        serializer = DocumentUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        file = serializer.validated_data.get('file')
        title = serializer.validated_data.get('title', file.name if file else 'Document')
        ext = file.name.rsplit('.', 1)[-1].lower() if file else 'txt'
        workspace = self._resolve_workspace(request, serializer.validated_data)

        document = Document.objects.create(
            user=request.user,
            title=title,
            file=file,
            file_type=ext,
            status=Document.Status.PENDING,
            workspace=workspace,
        )

        # Trigger async processing
        process_document_task.delay(str(document.id))

        # Update user stats
        request.user.documents_count += 1
        request.user.save(update_fields=['documents_count'])

        # Bump workspace updated_at for ordering
        if workspace:
            workspace.save(update_fields=['updated_at'])

        logger.info(f"Document {document.id} uploaded by user {request.user.id}"
                    f"{' → workspace ' + str(workspace.id) if workspace else ''}")
        return Response(DocumentSerializer(document).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'])
    def from_url(self, request):
        """Create document from web URL. Optional: workspace_id"""
        serializer = DocumentUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        url = serializer.validated_data.get('url')
        title = serializer.validated_data.get('title', url)
        workspace = self._resolve_workspace(request, serializer.validated_data)

        document = Document.objects.create(
            user=request.user,
            title=title,
            url=url,
            file_type=Document.FileType.WEB,
            status=Document.Status.PENDING,
            workspace=workspace,
        )

        process_document_task.delay(str(document.id))

        request.user.documents_count += 1
        request.user.save(update_fields=['documents_count'])

        if workspace:
            workspace.save(update_fields=['updated_at'])

        return Response(DocumentSerializer(document).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def document_status(self, request, pk=None):
        """GET /api/documents/{id}/status/ — Polling endpoint"""
        document = self.get_object()
        return Response(DocumentStatusSerializer(document).data)

    @action(detail=True, methods=['get'])
    def chunks(self, request, pk=None):
        """GET /api/documents/{id}/chunks/ — List all chunks"""
        document = self.get_object()
        chunks = document.chunks.all()
        serializer = DocumentChunkSerializer(chunks, many=True)
        return Response(serializer.data)

    def destroy(self, request, *args, **kwargs):
        """Delete document + remove from ChromaDB"""
        document = self.get_object()

        # Remove vectors from ChromaDB
        try:
            from services.rag.vector_store import VectorStore
            VectorStore().delete_document(str(document.id))
        except Exception as e:
            logger.warning(f"Could not delete ChromaDB vectors for {document.id}: {e}")

        document.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
