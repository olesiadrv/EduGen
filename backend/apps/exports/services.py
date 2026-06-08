"""
Export services — PDF, Markdown, Anki CSV, Moodle GIFT, JSON.
"""
import io
import csv
import json
import logging

logger = logging.getLogger(__name__)


class ExportService:
    """
    Converts GenerationResult JSON content into various export formats.
    """

    @staticmethod
    def to_pdf(session_id: str) -> bytes:
        """Export generation result as PDF using reportlab."""
        from .utils import get_result_or_raise
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.enums import TA_LEFT, TA_CENTER
        from reportlab.lib.colors import HexColor
        from reportlab.platypus import (
            SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        )
        from reportlab.lib import colors
        from reportlab.lib.units import cm

        result = get_result_or_raise(session_id)
        content = result.content
        gen_type = result.session.generation_type
        doc_title = result.session.document.title

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer, pagesize=A4,
            leftMargin=2*cm, rightMargin=2*cm,
            topMargin=2*cm, bottomMargin=2*cm
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle('Title', parent=styles['Title'],
                                     textColor=HexColor('#1E3A5F'), fontSize=18)
        heading_style = ParagraphStyle('Heading', parent=styles['Heading2'],
                                       textColor=HexColor('#2563EB'))
        body_style = styles['Normal']

        story = []

        # Title
        story.append(Paragraph(f"EduGen — {doc_title}", title_style))
        story.append(Spacer(1, 0.5*cm))

        if gen_type == 'summary':
            ExportService._pdf_summary(story, content, heading_style, body_style)
        elif gen_type == 'glossary':
            ExportService._pdf_glossary(story, content, heading_style, body_style)
        elif gen_type in ('mcq', 'open_questions'):
            ExportService._pdf_questions(story, content, gen_type, heading_style, body_style)

        doc.build(story)
        return buffer.getvalue()

    @staticmethod
    def _pdf_summary(story, content, heading_style, body_style):
        from reportlab.platypus import Paragraph, Spacer
        from reportlab.lib.units import cm
        for section in content.get('sections', []):
            story.append(Paragraph(section.get('heading', ''), heading_style))
            story.append(Paragraph(section.get('summary', ''), body_style))
            for key_point in section.get('key_quotes', []):
                story.append(Paragraph(f"❝ {key_point}", body_style))
            story.append(Spacer(1, 0.3*cm))

    @staticmethod
    def _pdf_glossary(story, content, heading_style, body_style):
        from reportlab.platypus import Paragraph, Spacer
        from reportlab.lib.units import cm
        for term in content.get('terms', []):
            story.append(Paragraph(f"<b>{term.get('term')}</b>", body_style))
            story.append(Paragraph(term.get('definition', ''), body_style))
            if term.get('example'):
                story.append(Paragraph(f"Приклад: {term['example']}", body_style))
            story.append(Spacer(1, 0.2*cm))

    @staticmethod
    def _pdf_questions(story, content, gen_type, heading_style, body_style):
        from reportlab.platypus import Paragraph, Spacer
        from reportlab.lib.units import cm
        for q in content.get('questions', []):
            story.append(Paragraph(f"<b>{q['id']}. {q['question']}</b>", body_style))
            if gen_type == 'mcq':
                for letter, option in q.get('options', {}).items():
                    story.append(Paragraph(f"  {letter}) {option}", body_style))
                story.append(Paragraph(
                    f"<i>Правильна відповідь: {q.get('correct_answer')}</i>", body_style
                ))
            else:
                story.append(Paragraph(f"<i>{q.get('sample_answer', '')}</i>", body_style))
            story.append(Spacer(1, 0.3*cm))

    @staticmethod
    def to_markdown(session_id: str) -> str:
        """Export generation result as Markdown string."""
        from .utils import get_result_or_raise
        result = get_result_or_raise(session_id)
        content = result.content
        gen_type = result.session.generation_type
        doc_title = result.session.document.title

        lines = [f"# EduGen — {doc_title}\n"]

        if gen_type == 'summary':
            lines.append(f"## {content.get('title', 'Конспект')}\n")
            for section in content.get('sections', []):
                lines.append(f"### {section.get('heading', '')}\n")
                lines.append(f"{section.get('summary', '')}\n")
                for sub in section.get('subsections', []):
                    lines.append(f"#### {sub.get('heading', '')}\n")
                    lines.append(f"{sub.get('content', '')}\n")
                    for kp in sub.get('key_points', []):
                        lines.append(f"- {kp}")
                lines.append("")

        elif gen_type == 'glossary':
            lines.append("## Глосарій\n")
            for term in content.get('terms', []):
                lines.append(f"**{term['term']}** — {term['definition']}")
                if term.get('formula'):
                    lines.append(f"  Formula: ${term['formula']}$")
                lines.append("")

        elif gen_type in ('mcq', 'open_questions'):
            lines.append("## Питання\n")
            for q in content.get('questions', []):
                lines.append(f"**{q['id']}. {q['question']}**\n")
                if gen_type == 'mcq':
                    for letter, option in q.get('options', {}).items():
                        mark = '✓' if letter == q.get('correct_answer') else ' '
                        lines.append(f"- [{mark}] {letter}) {option}")
                    lines.append(f"\n> {q.get('explanation', '')}")
                else:
                    lines.append(f"> Зразок відповіді: {q.get('sample_answer', '')}")
                lines.append("")

        return '\n'.join(lines)

    @staticmethod
    def to_anki_csv(session_id: str) -> str:
        """Export glossary as Anki-compatible CSV (Front, Back format)."""
        from .utils import get_result_or_raise
        result = get_result_or_raise(session_id)
        content = result.content

        output = io.StringIO()
        writer = csv.writer(output)

        if result.session.generation_type == 'glossary':
            for term in content.get('terms', []):
                front = term.get('term', '')
                back = term.get('definition', '')
                if term.get('example'):
                    back += f"\nПриклад: {term['example']}"
                writer.writerow([front, back])
        elif result.session.generation_type in ('mcq', 'open_questions'):
            for q in content.get('questions', []):
                front = q.get('question', '')
                if result.session.generation_type == 'mcq':
                    back = f"Відповідь: {q.get('correct_answer')}\n{q.get('explanation', '')}"
                else:
                    back = q.get('sample_answer', '')
                writer.writerow([front, back])

        return output.getvalue()

    @staticmethod
    def to_moodle_gift(session_id: str) -> str:
        """Export MCQ as Moodle GIFT format."""
        from .utils import get_result_or_raise
        result = get_result_or_raise(session_id)
        content = result.content

        if result.session.generation_type != 'mcq':
            raise ValueError("GIFT format is only available for MCQ questions.")

        lines = ["// EduGen — Moodle GIFT Export\n"]
        for q in content.get('questions', []):
            question_text = q['question'].replace('{', '\\{').replace('}', '\\}')
            lines.append(f"::{q['id']}::[html]{question_text}{{")
            for letter, option in q.get('options', {}).items():
                option_text = option.replace('~', '\\~').replace('=', '\\=')
                if letter == q.get('correct_answer'):
                    lines.append(f"\t={option_text}")
                else:
                    feedback = q.get('distractor_explanations', {}).get(letter, '')
                    lines.append(f"\t~{option_text}#{feedback}")
            lines.append("}\n")

        return '\n'.join(lines)
