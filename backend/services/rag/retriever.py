"""
SmartRetriever — context retrieval strategies for different generation types.
Returns relevant chunks from ChromaDB + PostgreSQL.
"""
import logging
from typing import List, Optional

logger = logging.getLogger(__name__)

MAX_CONTEXT_TOKENS = 8000  # Reserve for prompt + output


class SmartRetriever:
    """
    Retrieves relevant chunks with different strategies:
    - Summary: all chunks in order
    - Questions: diverse chunks from multiple sections
    - Glossary: definition-heavy chunks
    """

    def __init__(self):
        from services.rag.embedder import get_embedder
        from services.rag.vector_store import VectorStore
        self.embedder = get_embedder()
        self.vector_store = VectorStore()

    def retrieve_for_summary(
        self, document_id: str, section_filter: Optional[str] = None
    ) -> List[dict]:
        """
        For Summary: get all chunks ordered, or section-filtered.
        """
        if section_filter:
            query_emb = self.embedder.embed_query(section_filter)
            chunks = self.vector_store.search(
                query_embedding=query_emb,
                document_id=document_id,
                n_results=20,
                section_filter=section_filter
            )
            chunks = sorted(chunks, key=lambda x: x['metadata'].get('chunk_index', 0))
        else:
            # All chunks in document order
            chunks = self.vector_store.get_all_for_document(document_id)

        return self._trim_to_token_limit(chunks)

    def retrieve_for_questions(
        self, document_id: str, config: dict
    ) -> List[dict]:
        """
        For MCQ/Open Questions: diverse chunks from different sections.
        More questions → more context needed.
        """
        section_filter = config.get('section_filter')
        question_count = config.get('question_count', 10)

        n_chunks = min(question_count * 2, 15)
        query = 'main concepts, definitions, important facts, key principles'
        if section_filter:
            query = f"main concepts and key information in {section_filter}"

        query_emb = self.embedder.embed_query(query)
        chunks = self.vector_store.search(
            query_embedding=query_emb,
            document_id=document_id,
            n_results=n_chunks,
            section_filter=section_filter if section_filter else None
        )

        # Add neighboring chunks for better context
        chunks = self._add_neighboring_chunks(chunks, document_id)
        return self._trim_to_token_limit(chunks)

    def retrieve_for_glossary(self, document_id: str) -> List[dict]:
        """
        For Glossary: search for definition-heavy content.
        Queries multiple patterns and deduplicates.
        """
        definition_queries = [
            "definition term means is defined as",
            "formula equation calculation",
            "concept theory principle law",
            "abbreviation acronym stands for",
        ]

        seen_ids = set()
        all_chunks = []

        for query in definition_queries:
            query_emb = self.embedder.embed_query(query)
            hits = self.vector_store.search(
                query_embedding=query_emb,
                document_id=document_id,
                n_results=5
            )
            for hit in hits:
                cid = hit['chroma_id']
                if cid not in seen_ids:
                    seen_ids.add(cid)
                    all_chunks.append(hit)

        # Sort by chunk_index for logical order
        all_chunks.sort(key=lambda x: x['metadata'].get('chunk_index', 0))
        return self._trim_to_token_limit(all_chunks)

    def _trim_to_token_limit(self, chunks: List[dict]) -> List[dict]:
        """Trim chunks list to stay within token budget."""
        result = []
        total_tokens = 0
        for chunk in chunks:
            token_count = chunk['metadata'].get('token_count', len(chunk['content']) // 4)
            if total_tokens + token_count > MAX_CONTEXT_TOKENS:
                break
            result.append(chunk)
            total_tokens += token_count
        return result

    def _add_neighboring_chunks(
        self, chunks: List[dict], document_id: str
    ) -> List[dict]:
        """
        Add neighboring chunks (prev/next) for better context.
        Uses PostgreSQL for ordered lookup.
        """
        from apps.documents.models import DocumentChunk

        chunk_indices = {c['metadata'].get('chunk_index', 0) for c in chunks}
        neighbor_indices = set()
        for idx in chunk_indices:
            neighbor_indices.add(idx - 1)
            neighbor_indices.add(idx + 1)

        new_indices = neighbor_indices - chunk_indices
        if not new_indices:
            return chunks

        db_neighbors = DocumentChunk.objects.filter(
            document__id=document_id,
            chunk_index__in=new_indices
        ).values('chunk_index', 'content', 'section_title', 'page_number', 'token_count', 'chroma_id')

        neighbor_dicts = []
        for nb in db_neighbors:
            neighbor_dicts.append({
                'chroma_id': nb['chroma_id'],
                'content': nb['content'],
                'metadata': {
                    'chunk_index': nb['chunk_index'],
                    'section_title': nb['section_title'],
                    'page_number': nb['page_number'],
                    'token_count': nb['token_count'],
                },
                'distance': 1.0,  # Lower priority
            })

        all_chunks = chunks + neighbor_dicts
        return sorted(all_chunks, key=lambda x: x['metadata'].get('chunk_index', 0))
