"""
Embedder — sentence-transformers based local embedding.
Singleton pattern to avoid reloading the model on every request.
Model: paraphrase-multilingual-mpnet-base-v2 (supports Ukrainian)
"""
import logging
from typing import List

logger = logging.getLogger(__name__)

_embedder_instance = None


def get_embedder() -> 'Embedder':
    """Singleton accessor — model loads once at Django startup."""
    global _embedder_instance
    if _embedder_instance is None:
        _embedder_instance = Embedder()
    return _embedder_instance


class Embedder:
    """
    Local embedding using sentence-transformers.
    - Model: paraphrase-multilingual-mpnet-base-v2
    - Dimension: 768
    - Supports: Ukrainian, English, 50+ languages
    - Batch processing: 32 texts at a time
    """

    BATCH_SIZE = 32
    EMBEDDING_DIM = 768

    def __init__(self):
        from django.conf import settings
        model_name = getattr(settings, 'EMBEDDING_MODEL', 'paraphrase-multilingual-mpnet-base-v2')
        cache_dir = str(getattr(settings, 'EMBEDDING_CACHE_DIR', '.cache/transformers'))

        logger.info(f"Loading embedding model: {model_name}")
        from sentence_transformers import SentenceTransformer
        self.model = SentenceTransformer(model_name, cache_folder=cache_dir)
        logger.info(f"Embedding model loaded. Dimension: {self.EMBEDDING_DIM}")

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """
        Embed a list of texts into vectors.
        Processes in batches to manage memory.
        Returns list of 768-dimensional float vectors.
        """
        if not texts:
            return []

        all_embeddings = []

        for i in range(0, len(texts), self.BATCH_SIZE):
            batch = texts[i:i + self.BATCH_SIZE]
            batch_embeddings = self.model.encode(
                batch,
                convert_to_tensor=False,
                show_progress_bar=False,
                normalize_embeddings=True  # For cosine similarity
            )
            all_embeddings.extend(batch_embeddings.tolist())
            logger.debug(f"Embedded batch {i//self.BATCH_SIZE + 1}: {len(batch)} texts")

        logger.info(f"Embedded {len(texts)} texts")
        return all_embeddings

    def embed_query(self, query: str) -> List[float]:
        """Embed a single query string."""
        return self.embed_texts([query])[0]
