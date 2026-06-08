"""
Celery tasks for document processing pipeline.
parse → chunk → embed → store in ChromaDB
"""
import logging
from celery import shared_task
from django.db import transaction

logger = logging.getLogger(__name__)


@shared_task(
    bind=True,
    queue='documents',
    max_retries=3,
    default_retry_delay=60,
    name='apps.documents.tasks.process_document_task'
)
def process_document_task(self, document_id: str):
    """
    Full document processing pipeline:
    1. Parse file/URL → raw text
    2. Detect language
    3. Split into chunks (SemanticChunker)
    4. Save chunks to PostgreSQL
    5. Create embeddings (sentence-transformers)
    6. Store vectors in ChromaDB
    7. Mark document as 'ready'
    """
    from .models import Document, DocumentChunk
    from services.parsers.pdf_parser import PDFParser
    from services.parsers.docx_parser import DOCXParser
    from services.parsers.web_parser import WebParser
    from services.rag.chunker import SemanticChunker
    from services.rag.embedder import Embedder
    from services.rag.vector_store import VectorStore

    try:
        document = Document.objects.get(id=document_id)
    except Document.DoesNotExist:
        logger.error(f"Document {document_id} not found")
        return

    def update_progress(progress: int, step: str):
        Document.objects.filter(id=document_id).update(
            processing_progress=progress,
            processing_step=step
        )
        logger.info(f"Document {document_id}: {progress}% — {step}")

    try:
        # 1. Mark as processing
        document.status = Document.Status.PROCESSING
        document.save(update_fields=['status'])
        update_progress(5, 'Початок обробки...')

        # 2. Parse document
        update_progress(10, 'Читання документа...')
        text = ''
        metadata = {}

        if document.file_type == Document.FileType.PDF:
            parser = PDFParser()
            text, metadata = parser.parse(document.file.path)
        elif document.file_type == Document.FileType.DOCX:
            parser = DOCXParser()
            text, metadata = parser.parse(document.file.path)
        elif document.file_type == Document.FileType.TXT:
            with open(document.file.path, 'r', encoding='utf-8', errors='ignore') as f:
                text = f.read()
        elif document.file_type == Document.FileType.WEB:
            parser = WebParser()
            text, metadata = parser.parse(document.url)

        if not text.strip():
            raise ValueError('Не вдалося витягти текст з документа.')

        update_progress(25, 'Текст вилучено, визначаємо мову...')

        # 3. Detect language
        try:
            from langdetect import detect
            language = detect(text[:2000])
        except Exception:
            language = 'uk'

        document.language = language
        document.save(update_fields=['language'])

        # 4. Semantic chunking
        update_progress(35, 'Розбиваємо на семантичні блоки...')
        chunker = SemanticChunker()
        chunks = chunker.chunk(text, metadata)

        if not chunks:
            raise ValueError('Не вдалося розбити документ на блоки.')

        # 5. Save chunks to PostgreSQL
        update_progress(50, f'Зберігаємо {len(chunks)} блоків...')
        with transaction.atomic():
            DocumentChunk.objects.filter(document=document).delete()
            db_chunks = []
            for chunk in chunks:
                db_chunks.append(DocumentChunk(
                    document=document,
                    chunk_index=chunk.chunk_index,
                    content=chunk.content,
                    section_title=chunk.section_title,
                    page_number=chunk.page_number,
                    token_count=chunk.token_count,
                ))
            DocumentChunk.objects.bulk_create(db_chunks)

        update_progress(65, 'Створюємо embeddings...')

        # 6. Create embeddings
        embedder = Embedder()
        texts = [chunk.content for chunk in chunks]
        embeddings = embedder.embed_texts(texts)

        update_progress(80, 'Зберігаємо вектори в ChromaDB...')

        # 7. Store in ChromaDB
        vector_store = VectorStore()
        chroma_ids = vector_store.add_chunks(
            document_id=str(document.id),
            chunks=chunks,
            embeddings=embeddings,
            user_id=str(document.user_id)
        )

        # Update chroma_ids in DB
        db_chunk_objs = DocumentChunk.objects.filter(document=document).order_by('chunk_index')
        for i, db_chunk in enumerate(db_chunk_objs):
            if i < len(chroma_ids):
                db_chunk.chroma_id = chroma_ids[i]
        DocumentChunk.objects.bulk_update(db_chunk_objs, ['chroma_id'])

        # 8. Mark as ready
        Document.objects.filter(id=document_id).update(
            status=Document.Status.READY,
            total_chunks=len(chunks),
            processing_progress=100,
            processing_step='Готово!'
        )
        logger.info(f"Document {document_id} processed successfully: {len(chunks)} chunks")

    except Exception as exc:
        logger.error(f"Document {document_id} processing failed: {exc}", exc_info=True)
        Document.objects.filter(id=document_id).update(
            status=Document.Status.ERROR,
            error_message=str(exc)[:500],
            processing_step='Помилка обробки'
        )
        # Retry with exponential backoff
        raise self.retry(exc=exc, countdown=60 * (self.request.retries + 1))
