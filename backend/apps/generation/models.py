"""
Generation app models: GenerationSession and GenerationResult.
"""
import uuid
from django.db import models
from django.conf import settings


class GenerationSession(models.Model):
    class GenerationType(models.TextChoices):
        SUMMARY = 'summary', 'Конспект'
        GLOSSARY = 'glossary', 'Глосарій'
        MCQ = 'mcq', 'Тест (вибір відповіді)'
        OPEN_QUESTIONS = 'open_questions', 'Відкриті питання'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Очікує'
        PROCESSING = 'processing', 'Генерується'
        READY = 'ready', 'Готово'
        ERROR = 'error', 'Помилка'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    document = models.ForeignKey(
        'documents.Document', on_delete=models.CASCADE, related_name='sessions'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='sessions'
    )
    generation_type = models.CharField(max_length=20, choices=GenerationType.choices)
    config = models.JSONField(default=dict)  # bloom_level, question_count, section_filter
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    error_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'generation_sessions'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.generation_type} for {self.document.title}"


class GenerationResult(models.Model):
    session = models.OneToOneField(
        GenerationSession, on_delete=models.CASCADE, related_name='result'
    )
    content = models.JSONField()           # Structured JSON result
    raw_llm_response = models.TextField(blank=True)
    tokens_used = models.PositiveIntegerField(default=0)
    generation_time_ms = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'generation_results'

    def __str__(self):
        return f"Result for session {self.session_id}"
