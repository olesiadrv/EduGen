from django.contrib import admin
from .models import Document, DocumentChunk


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'file_type', 'status', 'total_chunks', 'created_at')
    list_filter = ('status', 'file_type', 'language')
    search_fields = ('title', 'user__email')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(DocumentChunk)
class DocumentChunkAdmin(admin.ModelAdmin):
    list_display = ('document', 'chunk_index', 'section_title', 'token_count')
    list_filter = ('document__status',)
    search_fields = ('document__title', 'section_title')
