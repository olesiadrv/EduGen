"""
Document models — Workspace, Document, DocumentChunk.
"""
import uuid
from django.db import models
from django.conf import settings


class Workspace(models.Model):
    """
    A "room" that groups multiple documents together.
    Users can generate content from any document inside the room.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='workspaces'
    )
    title = models.CharField(max_length=500)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'workspaces'
        ordering = ['-updated_at']
        verbose_name = 'Кімната'
        verbose_name_plural = 'Кімнати'

    def __str__(self):
        return self.title


class Document(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Очікує обробки'
        PROCESSING = 'processing', 'Обробляється'
        READY = 'ready', 'Готово'
        ERROR = 'error', 'Помилка'

    class FileType(models.TextChoices):
        PDF = 'pdf', 'PDF'
        DOCX = 'docx', 'DOCX'
        TXT = 'txt', 'TXT'
        WEB = 'web', 'Web URL'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='documents'
    )
    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='documents'
    )
    title = models.CharField(max_length=500)
    file = models.FileField(upload_to='documents/%Y/%m/', blank=True, null=True)
    url = models.URLField(max_length=2000, blank=True, null=True)
    file_type = models.CharField(max_length=10, choices=FileType.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)

    # Processing results
    total_chunks = models.PositiveIntegerField(default=0)
    language = models.CharField(max_length=10, blank=True)  # ISO 639-1
    error_message = models.TextField(blank=True)

    # Processing progress (for frontend progress bar)
    processing_progress = models.PositiveSmallIntegerField(default=0)  # 0-100%
    processing_step = models.CharField(max_length=100, blank=True)  # "Parsing page 5/50..."

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'documents'
        ordering = ['-created_at']
        verbose_name = 'Документ'
        verbose_name_plural = 'Документи'

    def __str__(self):
        return f"{self.title} ({self.status})"


class DocumentChunk(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='chunks'
    )
    chunk_index = models.PositiveIntegerField()  # Position in document
    content = models.TextField()
    section_title = models.CharField(max_length=500, blank=True)
    page_number = models.PositiveIntegerField(null=True, blank=True)
    token_count = models.PositiveIntegerField(default=0)
    chroma_id = models.CharField(max_length=200, blank=True)  # ID in ChromaDB

    class Meta:
        db_table = 'document_chunks'
        ordering = ['chunk_index']
        unique_together = ['document', 'chunk_index']
        verbose_name = 'Чанк документа'
        verbose_name_plural = 'Чанки документів'

    def __str__(self):
        return f"Chunk {self.chunk_index} of {self.document.title}"
