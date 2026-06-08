from django.urls import path
from .views import PDFExportView, MarkdownExportView, AnkiExportView, MoodleExportView

urlpatterns = [
    path('<uuid:session_id>/pdf/', PDFExportView.as_view(), name='export-pdf'),
    path('<uuid:session_id>/markdown/', MarkdownExportView.as_view(), name='export-markdown'),
    path('<uuid:session_id>/anki/', AnkiExportView.as_view(), name='export-anki'),
    path('<uuid:session_id>/moodle/', MoodleExportView.as_view(), name='export-moodle'),
]
