"""
DOCX Parser using python-docx.
Extracts paragraphs with heading hierarchy preserved.
"""
import logging

logger = logging.getLogger(__name__)


class DOCXParser:
    """
    Parses DOCX files extracting text with heading structure.
    Preserves Heading 1/2/3 styles as section markers.
    """

    def parse(self, file_path: str) -> tuple[str, dict]:
        from docx import Document

        doc = Document(file_path)
        sections = []
        full_text_parts = []
        current_heading = 'Introduction'

        for para in doc.paragraphs:
            text = para.text.strip()
            if not text:
                continue

            style = para.style.name if para.style else ''

            # Detect headings
            if style.startswith('Heading 1'):
                current_heading = text
                full_text_parts.append(f"\n## {text}\n")
            elif style.startswith('Heading 2'):
                current_heading = text
                full_text_parts.append(f"\n### {text}\n")
            elif style.startswith('Heading 3'):
                full_text_parts.append(f"\n#### {text}\n")
            else:
                full_text_parts.append(text)

        full_text = '\n'.join(full_text_parts)
        metadata = {
            'parser': 'python-docx',
            'total_pages': None,
            'paragraphs': len(doc.paragraphs),
        }

        logger.info(f"DOCX parsed: {len(full_text)} chars")
        return full_text, metadata
