"""
Exports app views.
"""
import logging
from django.http import HttpResponse
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import NotFound, ValidationError

from apps.generation.models import GenerationSession
from .services import ExportService

logger = logging.getLogger(__name__)


class BaseExportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_session(self, session_id: str, request) -> GenerationSession:
        try:
            session = GenerationSession.objects.get(id=session_id, user=request.user)
        except GenerationSession.DoesNotExist:
            raise NotFound("Сесія генерації не знайдена.")
        if session.status != GenerationSession.Status.READY:
            raise ValidationError(f"Генерація ще не завершена (статус: {session.status}).")
        return session


class PDFExportView(BaseExportView):
    """GET /api/export/{session_id}/pdf/"""

    def get(self, request, session_id):
        session = self.get_session(session_id, request)
        try:
            pdf_bytes = ExportService.to_pdf(str(session.id))
            filename = f"edugen_{session.generation_type}_{session.id}.pdf"
            response = HttpResponse(pdf_bytes, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            logger.error(f"PDF export failed for {session_id}: {e}")
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class MarkdownExportView(BaseExportView):
    """GET /api/export/{session_id}/markdown/"""

    def get(self, request, session_id):
        session = self.get_session(session_id, request)
        try:
            md_content = ExportService.to_markdown(str(session.id))
            filename = f"edugen_{session.generation_type}_{session.id}.md"
            response = HttpResponse(md_content, content_type='text/markdown; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class AnkiExportView(BaseExportView):
    """GET /api/export/{session_id}/anki/"""

    def get(self, request, session_id):
        session = self.get_session(session_id, request)
        try:
            csv_content = ExportService.to_anki_csv(str(session.id))
            filename = f"edugen_anki_{session.id}.csv"
            response = HttpResponse(csv_content, content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class MoodleExportView(BaseExportView):
    """GET /api/export/{session_id}/moodle/"""

    def get(self, request, session_id):
        session = self.get_session(session_id, request)
        try:
            gift_content = ExportService.to_moodle_gift(str(session.id))
            filename = f"edugen_moodle_{session.id}.txt"
            response = HttpResponse(gift_content, content_type='text/plain; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
