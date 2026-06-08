"""
Generation app views.
"""
import logging
from rest_framework import permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet
from rest_framework.mixins import ListModelMixin, RetrieveModelMixin

from .models import GenerationSession, GenerationResult
from .serializers import (
    GenerationRequestSerializer, GenerationSessionSerializer, GenerationResultSerializer
)
from .tasks import generate_content_task

logger = logging.getLogger(__name__)


class GenerationViewSet(GenericViewSet, ListModelMixin, RetrieveModelMixin):
    """
    Endpoints:
    - POST   /api/generate/             — Start generation
    - GET    /api/generate/             — List sessions (history)
    - GET    /api/generate/{id}/        — Session detail
    - GET    /api/generate/{id}/status/ — Polling status
    - GET    /api/generate/{id}/result/ — Get result
    """
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = GenerationSessionSerializer

    def get_queryset(self):
        return GenerationSession.objects.filter(
            user=self.request.user
        ).select_related('document', 'result')

    def create(self, request):
        """POST /api/generate/ — Start a new generation session"""
        serializer = GenerationRequestSerializer(
            data=request.data, context={'request': request}
        )
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        from apps.documents.models import Document
        document = Document.objects.get(id=data['document_id'], user=request.user)

        session = GenerationSession.objects.create(
            document=document,
            user=request.user,
            generation_type=data['generation_type'],
            config=data.get('config', {}),
            status=GenerationSession.Status.PENDING,
        )

        # Queue async generation
        generate_content_task.delay(str(session.id))

        # Update user stats
        request.user.generations_count += 1
        request.user.save(update_fields=['generations_count'])

        logger.info(f"Generation session {session.id} created by user {request.user.id}")
        return Response(GenerationSessionSerializer(session).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def session_status(self, request, pk=None):
        """GET /api/generate/{id}/status/ — Poll generation status"""
        session = self.get_object()
        return Response({
            'id': str(session.id),
            'status': session.status,
            'error_message': session.error_message,
        })

    @action(detail=True, methods=['get'])
    def result(self, request, pk=None):
        """GET /api/generate/{id}/result/ — Get completed result"""
        session = self.get_object()
        if session.status != GenerationSession.Status.READY:
            return Response(
                {'detail': f'Генерація ще не завершена (статус: {session.status}).'},
                status=status.HTTP_409_CONFLICT
            )
        try:
            return Response(GenerationResultSerializer(session.result).data)
        except GenerationResult.DoesNotExist:
            return Response(
                {'detail': 'Результат не знайдено.'},
                status=status.HTTP_404_NOT_FOUND
            )
