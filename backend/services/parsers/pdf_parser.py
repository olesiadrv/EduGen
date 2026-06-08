"""
PDF Parser using PyMuPDF (fitz) with pdfplumber fallback.
Extracts text page by page preserving metadata.
"""
import logging
from pathlib import Path

logger = logging.getLogger(__name__)


class PDFParser:
    """
    Parses PDF files extracting text and page metadata.
    Primary: PyMuPDF (fitz) — fast, handles most PDFs
    Fallback: pdfplumber — better for table-heavy PDFs
    """

    def parse(self, file_path: str) -> tuple[str, dict]:
        """
        Returns: (full_text, metadata)
        metadata = {
            'pages': [{page_num, text, word_count}],
            'total_pages': int,
            'has_images': bool,
        }
        """
        try:
            return self._parse_with_fitz(file_path)
        except Exception as e:
            logger.warning(f"PyMuPDF failed for {file_path}, trying pdfplumber: {e}")
            return self._parse_with_pdfplumber(file_path)

    def _parse_with_fitz(self, file_path: str) -> tuple[str, dict]:
        import fitz  # PyMuPDF

        doc = fitz.open(file_path)
        pages_data = []
        full_text_parts = []

        for page_num, page in enumerate(doc, start=1):
            text = page.get_text("text")
            cleaned = self._clean_text(text)

            if cleaned.strip():
                full_text_parts.append(f"[PAGE {page_num}]\n{cleaned}")
                pages_data.append({
                    'page_num': page_num,
                    'text': cleaned,
                    'word_count': len(cleaned.split()),
                    'has_images': len(page.get_images()) > 0
                })

        doc.close()

        has_images = any(p.get('has_images', False) for p in pages_data)
        total_text = '\n\n'.join(full_text_parts)

        metadata = {
            'pages': pages_data,
            'total_pages': len(pages_data),
            'has_images': has_images,
            'parser': 'PyMuPDF',
        }

        logger.info(f"PDF parsed: {len(pages_data)} pages, {len(total_text)} chars")
        return total_text, metadata

    def _parse_with_pdfplumber(self, file_path: str) -> tuple[str, dict]:
        import pdfplumber

        pages_data = []
        full_text_parts = []

        with pdfplumber.open(file_path) as pdf:
            for page_num, page in enumerate(pdf.pages, start=1):
                text = page.extract_text() or ''
                cleaned = self._clean_text(text)

                if cleaned.strip():
                    full_text_parts.append(f"[PAGE {page_num}]\n{cleaned}")
                    pages_data.append({
                        'page_num': page_num,
                        'text': cleaned,
                        'word_count': len(cleaned.split()),
                    })

        metadata = {
            'pages': pages_data,
            'total_pages': len(pages_data),
            'has_images': False,
            'parser': 'pdfplumber',
        }
        return '\n\n'.join(full_text_parts), metadata

    def _clean_text(self, text: str) -> str:
        """Remove excessive whitespace, fix common PDF artifacts"""
        import re
        # Fix hyphenated line breaks
        text = re.sub(r'-\n', '', text)
        # Normalize line breaks
        text = re.sub(r'\n{3,}', '\n\n', text)
        # Remove non-printable characters
        text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)
        return text.strip()
