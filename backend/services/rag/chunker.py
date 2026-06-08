"""
SemanticChunker — splits documents into semantic chunks.
Strategy: headings first, then sentence-level splitting with overlap.
"""
import re
import logging
from dataclasses import dataclass
from typing import List, Optional

logger = logging.getLogger(__name__)


@dataclass
class TextChunk:
    content: str
    chunk_index: int
    section_title: str
    page_number: Optional[int]
    token_count: int


class SemanticChunker:
    """
    Hierarchical semantic splitting:
    1. Split by headings (natural section boundaries)
    2. If section > MAX_CHUNK_TOKENS → split by sentences
    3. Add overlap between chunks for context continuity
    """

    MAX_CHUNK_TOKENS = 800    # ~600 words
    MIN_CHUNK_TOKENS = 50     # Discard too-small chunks
    OVERLAP_TOKENS = 100      # Overlap between adjacent chunks

    # Heading patterns for different document formats
    HEADING_PATTERNS = [
        r'^#{1,3}\s+(.+)$',                          # Markdown: # Title
        r'^\[PAGE\s+\d+\]',                          # Our PDF page markers
        r'^(\d+\.)+\s+(.+)$',                        # Numbered: 1.2.3 Title
        r'^(Розділ|Глава|Chapter|Section|Part)\s+\d+',  # Explicit sections
        r'^[А-ЯЇІЄ\s]{6,}[:\.]?\s*$',               # ALL CAPS Ukrainian
        r'^[A-Z\s]{6,}[:\.]?\s*$',                  # ALL CAPS English
    ]

    def chunk(self, text: str, metadata: dict = None) -> List[TextChunk]:
        """Main entry point: returns list of TextChunk objects."""
        if not text or not text.strip():
            return []

        # 1. Split by structural headings
        sections = self._split_by_headings(text)
        logger.debug(f"Split into {len(sections)} sections")

        chunks = []
        chunk_index = 0

        for section in sections:
            section_tokens = self._count_tokens(section['content'])

            if section_tokens < self.MIN_CHUNK_TOKENS:
                # Skip tiny sections
                continue
            elif section_tokens <= self.MAX_CHUNK_TOKENS:
                # Section fits in one chunk
                chunks.append(TextChunk(
                    content=section['content'].strip(),
                    chunk_index=chunk_index,
                    section_title=section['title'],
                    page_number=section.get('page'),
                    token_count=section_tokens
                ))
                chunk_index += 1
            else:
                # Section too large → split by sentences
                sub_chunks = self._split_by_sentences(
                    section['content'],
                    section['title'],
                    section.get('page')
                )
                for sc in sub_chunks:
                    sc.chunk_index = chunk_index
                    chunks.append(sc)
                    chunk_index += 1

        logger.info(f"Created {len(chunks)} chunks")
        return chunks

    def _split_by_headings(self, text: str) -> list:
        """Split text into sections at heading boundaries."""
        lines = text.split('\n')
        sections = []
        current = {'title': 'Introduction', 'content': '', 'page': None}

        for line in lines:
            # Detect page number from our markers
            page_match = re.match(r'^\[PAGE\s+(\d+)\]', line)
            if page_match:
                current['page'] = int(page_match.group(1))
                continue

            heading = self._detect_heading(line)
            if heading:
                if current['content'].strip():
                    sections.append(current)
                current = {'title': heading, 'content': '', 'page': current.get('page')}
            else:
                current['content'] += line + '\n'

        if current['content'].strip():
            sections.append(current)

        return sections if sections else [{'title': 'Document', 'content': text, 'page': None}]

    def _split_by_sentences(
        self, text: str, section_title: str, page: Optional[int]
    ) -> List[TextChunk]:
        """Split large sections into sentence-level chunks with overlap."""
        # Split on sentence boundaries (handles Ukrainian and English)
        sentences = re.split(r'(?<=[.!?])\s+(?=[А-ЯЇІЄ\u0400-\u04FFA-Z])', text)

        chunks = []
        current_sentences = []
        current_tokens = 0

        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue

            sent_tokens = self._count_tokens(sentence)

            if current_tokens + sent_tokens > self.MAX_CHUNK_TOKENS and current_sentences:
                # Save current chunk
                content = ' '.join(current_sentences)
                chunks.append(TextChunk(
                    content=content,
                    chunk_index=0,  # Will be set by caller
                    section_title=section_title,
                    page_number=page,
                    token_count=current_tokens
                ))
                # Keep overlap sentences for next chunk
                current_sentences = self._get_overlap_sentences(current_sentences)
                current_tokens = sum(self._count_tokens(s) for s in current_sentences)

            current_sentences.append(sentence)
            current_tokens += sent_tokens

        # Handle remaining sentences
        if current_sentences and current_tokens >= self.MIN_CHUNK_TOKENS:
            chunks.append(TextChunk(
                content=' '.join(current_sentences),
                chunk_index=0,
                section_title=section_title,
                page_number=page,
                token_count=current_tokens
            ))

        return chunks

    def _count_tokens(self, text: str) -> int:
        """Approximate token count: 1 token ≈ 4 characters."""
        return max(1, len(text) // 4)

    def _detect_heading(self, line: str) -> Optional[str]:
        """Returns heading text or None."""
        line = line.strip()
        if not line or len(line) < 2:
            return None
        for pattern in self.HEADING_PATTERNS:
            if re.match(pattern, line, re.MULTILINE):
                return line
        return None

    def _get_overlap_sentences(self, sentences: list) -> list:
        """Returns last sentences that fit within OVERLAP_TOKENS."""
        result = []
        tokens = 0
        for sent in reversed(sentences):
            t = self._count_tokens(sent)
            if tokens + t > self.OVERLAP_TOKENS:
                break
            result.insert(0, sent)
            tokens += t
        return result
