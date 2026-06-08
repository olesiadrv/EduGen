from django.contrib import admin
from .models import GenerationSession, GenerationResult


@admin.register(GenerationSession)
class GenerationSessionAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'document', 'generation_type', 'status', 'created_at')
    list_filter = ('status', 'generation_type')
    search_fields = ('user__email', 'document__title')


@admin.register(GenerationResult)
class GenerationResultAdmin(admin.ModelAdmin):
    list_display = ('session', 'generation_time_ms', 'created_at')
    readonly_fields = ('created_at',)
