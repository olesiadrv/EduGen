from rest_framework import serializers
from .models import Document, DocumentChunk, Workspace
from apps.generation.models import GenerationSession


class DocumentChunkSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentChunk
        fields = ('id', 'chunk_index', 'content', 'section_title', 'page_number', 'token_count')


class DocumentSerializer(serializers.ModelSerializer):
    workspace_id = serializers.UUIDField(source='workspace.id', read_only=True, allow_null=True)

    class Meta:
        model = Document
        fields = (
            'id', 'title', 'file_type', 'status', 'total_chunks',
            'language', 'processing_progress', 'processing_step',
            'error_message', 'created_at', 'updated_at', 'workspace_id'
        )
        read_only_fields = (
            'id', 'status', 'total_chunks', 'language',
            'processing_progress', 'processing_step', 'error_message',
            'created_at', 'updated_at', 'workspace_id'
        )


class DocumentUploadSerializer(serializers.ModelSerializer):
    file = serializers.FileField(required=False)
    url = serializers.URLField(required=False)
    workspace_id = serializers.UUIDField(required=False, allow_null=True)

    class Meta:
        model = Document
        fields = ('title', 'file', 'url', 'workspace_id')

    def validate(self, attrs):
        file = attrs.get('file')
        url = attrs.get('url')
        if not file and not url:
            raise serializers.ValidationError('Потрібно надати файл або URL.')
        if file and url:
            raise serializers.ValidationError('Надайте або файл, або URL — не обидва.')
        return attrs

    def validate_file(self, value):
        from django.conf import settings
        max_size = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if value.size > max_size:
            raise serializers.ValidationError(
                f'Файл занадто великий. Максимум: {settings.MAX_UPLOAD_SIZE_MB}MB.'
            )
        allowed_exts = settings.ALLOWED_FILE_EXTENSIONS
        ext = value.name.rsplit('.', 1)[-1].lower()
        if ext not in allowed_exts:
            raise serializers.ValidationError(
                f'Непідтримуваний формат. Дозволено: {", ".join(allowed_exts)}'
            )
        return value


class DocumentStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = ('id', 'status', 'processing_progress', 'processing_step',
                  'total_chunks', 'error_message')


# ── Generation mini-serializer (for workspace detail) ──────────────────────────
class SessionInWorkspaceSerializer(serializers.ModelSerializer):
    document_title = serializers.CharField(source='document.title', read_only=True)
    document_id = serializers.UUIDField(source='document.id', read_only=True)

    class Meta:
        model = GenerationSession
        fields = ('id', 'document_id', 'document_title', 'generation_type', 'status', 'created_at')


# ── Workspace serializers ──────────────────────────────────────────────────────
class WorkspaceSerializer(serializers.ModelSerializer):
    documents_count = serializers.SerializerMethodField()
    generations_count = serializers.SerializerMethodField()
    last_activity = serializers.SerializerMethodField()

    class Meta:
        model = Workspace
        fields = ('id', 'title', 'description', 'documents_count', 'generations_count',
                  'last_activity', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')

    def get_documents_count(self, obj):
        return obj.documents.count()

    def get_generations_count(self, obj):
        return GenerationSession.objects.filter(document__workspace=obj).count()

    def get_last_activity(self, obj):
        session = GenerationSession.objects.filter(
            document__workspace=obj
        ).order_by('-created_at').first()
        if session:
            return session.created_at
        doc = obj.documents.order_by('-created_at').first()
        return doc.created_at if doc else obj.created_at


class WorkspaceDetailSerializer(WorkspaceSerializer):
    documents = DocumentSerializer(many=True, read_only=True)
    sessions = serializers.SerializerMethodField()

    class Meta(WorkspaceSerializer.Meta):
        fields = WorkspaceSerializer.Meta.fields + ('documents', 'sessions')

    def get_sessions(self, obj):
        sessions = GenerationSession.objects.filter(
            document__workspace=obj
        ).order_by('-created_at').select_related('document')
        return SessionInWorkspaceSerializer(sessions, many=True).data
