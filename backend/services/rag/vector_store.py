"""
VectorStore — ChromaDB integration.
One collection with document_id and user_id metadata for filtering.
"""
import logging
import uuid
from typing import List, Optional

logger = logging.getLogger(__name__)


class VectorStore:
    """
    ChromaDB vector store for semantic search.

    Collection schema per item:
    - id: unique chroma ID
    - embedding: 768-dim float vector
    - document: text content
    - metadata: {document_id, user_id, chunk_index, section_title, page_number}
    """

    def __init__(self):
        from django.conf import settings
        import chromadb
        from chromadb.config import Settings

        self.client = chromadb.HttpClient(
            host=settings.CHROMA_HOST,
            port=settings.CHROMA_PORT,
            settings=Settings(
                chroma_client_auth_provider="chromadb.auth.token_authn.TokenAuthClientProvider",
                chroma_client_auth_credentials=settings.CHROMA_TOKEN,
            )
        )
        self.collection = self.client.get_or_create_collection(
            name=settings.CHROMA_COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"}  # Cosine similarity
        )
        logger.info(f"ChromaDB connected. Collection: {settings.CHROMA_COLLECTION_NAME}")

    def add_chunks(
        self,
        document_id: str,
        chunks,
        embeddings: List[List[float]],
        user_id: str
    ) -> List[str]:
        """
        Add document chunks with their embeddings to ChromaDB.
        Returns list of chroma IDs.
        """
        if not chunks or not embeddings:
            return []

        ids = []
        documents = []
        metadatas = []

        for chunk, embedding in zip(chunks, embeddings):
            chroma_id = str(uuid.uuid4())
            ids.append(chroma_id)
            documents.append(chunk.content)
            metadatas.append({
                'document_id': document_id,
                'user_id': user_id,
                'chunk_index': chunk.chunk_index,
                'section_title': chunk.section_title or '',
                'page_number': chunk.page_number or 0,
                'token_count': chunk.token_count,
            })

        self.collection.add(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas
        )

        logger.info(f"Added {len(ids)} chunks to ChromaDB for document {document_id}")
        return ids

    def search(
        self,
        query_embedding: List[float],
        document_id: str,
        n_results: int = 5,
        section_filter: Optional[str] = None
    ) -> list:
        """
        Semantic search within a specific document.
        Returns list of dicts with content + metadata.
        """
        where = {'document_id': document_id}
        if section_filter:
            where['section_title'] = {'$contains': section_filter}

        try:
            results = self.collection.query(
                query_embeddings=[query_embedding],
                n_results=min(n_results, self.collection.count()),
                where=where,
                include=['documents', 'metadatas', 'distances']
            )
        except Exception as e:
            logger.error(f"ChromaDB search failed: {e}")
            return []

        hits = []
        if results and results['ids']:
            for i, doc_id in enumerate(results['ids'][0]):
                hits.append({
                    'chroma_id': doc_id,
                    'content': results['documents'][0][i],
                    'metadata': results['metadatas'][0][i],
                    'distance': results['distances'][0][i],
                })

        return hits

    def delete_document(self, document_id: str) -> None:
        """Remove all vectors for a document from ChromaDB."""
        try:
            self.collection.delete(where={'document_id': document_id})
            logger.info(f"Deleted ChromaDB vectors for document {document_id}")
        except Exception as e:
            logger.warning(f"Could not delete ChromaDB vectors for {document_id}: {e}")

    def get_all_for_document(self, document_id: str) -> list:
        """Get all chunks for ordered retrieval (for summary generation)."""
        try:
            results = self.collection.get(
                where={'document_id': document_id},
                include=['documents', 'metadatas']
            )
            chunks = []
            if results and results['ids']:
                for i, doc_id in enumerate(results['ids']):
                    chunks.append({
                        'chroma_id': doc_id,
                        'content': results['documents'][i],
                        'metadata': results['metadatas'][i],
                    })
            # Sort by chunk_index
            return sorted(chunks, key=lambda x: x['metadata'].get('chunk_index', 0))
        except Exception as e:
            logger.error(f"Failed to get all chunks for document {document_id}: {e}")
            return []
