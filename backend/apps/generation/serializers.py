from rest_framework import serializers
from .models import GenerationSession, GenerationResult


class GenerationConfigSerializer(serializers.Serializer):
    bloom_level = serializers.IntegerField(min_value=1, max_value=6, default=2)
    question_count = serializers.IntegerField(min_value=1, max_value=50, default=10)
    section_filter = serializers.CharField(max_length=200, required=False, allow_blank=True)


class GenerationRequestSerializer(serializers.Serializer):
    document_id = serializers.UUIDField()
    generation_type = serializers.ChoiceField(choices=GenerationSession.GenerationType.choices)
    config = GenerationConfigSerializer(required=False)

    def validate_document_id(self, value):
        from apps.documents.models import Document
        request = self.context.get('request')
        try:
            doc = Document.objects.get(id=value, user=request.user)
        except Document.DoesNotExist:
            raise serializers.ValidationError("Документ не знайдено.")
        if doc.status != Document.Status.READY:
            raise serializers.ValidationError(
                f"Документ ще не оброблено (статус: {doc.status})."
            )
        return value


class GenerationSessionSerializer(serializers.ModelSerializer):
    document_title = serializers.CharField(source='document.title', read_only=True)

    class Meta:
        model = GenerationSession
        fields = ('id', 'document_id', 'document_title', 'generation_type',
                  'config', 'status', 'error_message', 'created_at')
        read_only_fields = ('id', 'status', 'error_message', 'created_at')


class GenerationResultSerializer(serializers.ModelSerializer):
    session = GenerationSessionSerializer(read_only=True)

    class Meta:
        model = GenerationResult
        fields = ('id', 'session', 'content', 'generation_time_ms', 'created_at')
