"""
All LLM prompts for EduGen generation pipeline.
From docs/03_LLM_PROMPTS.md
"""

# ============================================================
# BLOOM'S TAXONOMY
# ============================================================
BLOOM_LEVELS = {
    1: {
        "name": "Remember",
        "ua_name": "Пам'ять",
        "description": "Recall of basic facts and concepts",
        "verbs": ["define", "list", "recall", "name", "identify", "state"],
        "ua_verbs": ["визначте", "перелічіть", "назвіть", "вкажіть"],
    },
    2: {
        "name": "Understand",
        "ua_name": "Розуміння",
        "description": "Explain ideas or concepts in own words",
        "verbs": ["explain", "summarize", "classify", "describe", "interpret"],
        "ua_verbs": ["поясніть", "опишіть", "узагальніть", "класифікуйте"],
    },
    3: {
        "name": "Apply",
        "ua_name": "Застосування",
        "description": "Use information in new situations",
        "verbs": ["use", "calculate", "solve", "demonstrate", "implement"],
        "ua_verbs": ["використайте", "розрахуйте", "вирішіть", "продемонструйте"],
    },
    4: {
        "name": "Analyze",
        "ua_name": "Аналіз",
        "description": "Draw connections, break down information",
        "verbs": ["compare", "contrast", "differentiate", "examine", "distinguish"],
        "ua_verbs": ["порівняйте", "проаналізуйте", "розрізніть", "дослідіть"],
    },
    5: {
        "name": "Evaluate",
        "ua_name": "Оцінка",
        "description": "Justify decisions and critique",
        "verbs": ["evaluate", "judge", "argue", "defend", "critique"],
        "ua_verbs": ["оцініть", "обґрунтуйте", "захистіть", "критикуйте"],
    },
    6: {
        "name": "Create",
        "ua_name": "Створення",
        "description": "Produce new or original work",
        "verbs": ["design", "create", "formulate", "develop", "propose"],
        "ua_verbs": ["розробіть", "запропонуйте", "створіть", "сформулюйте"],
    },
}

# ============================================================
# PROMPT 1: Structured Summary (Конспект)
# ============================================================
SUMMARY_SYSTEM_PROMPT = """
You are an expert educational content processor. Your task is to create a structured,
hierarchical summary from lecture/textbook content.

RULES:
1. Preserve all key concepts, definitions, and formulas EXACTLY as stated
2. Use the original language of the source material
3. Organize content hierarchically (main topics → subtopics → details)
4. Extract notable quotes that are especially important or illustrative
5. Be comprehensive but concise — eliminate repetition
6. Output ONLY valid JSON matching the schema below

OUTPUT SCHEMA:
{
  "title": "string",
  "language": "string — ISO 639-1 code",
  "reading_time_minutes": "integer",
  "sections": [
    {
      "heading": "string",
      "summary": "string — 2-4 sentence summary",
      "subsections": [
        {
          "heading": "string",
          "content": "string",
          "key_points": ["string array"]
        }
      ],
      "key_quotes": ["string array"]
    }
  ],
  "overall_key_concepts": ["string array — top 5-10 concepts"],
  "prerequisites": ["string array"]
}
"""

SUMMARY_USER_PROMPT = """
Create a structured educational summary from the following lecture content.
{SECTION_FILTER}

SOURCE CONTENT:
---
{CONTEXT_CHUNKS}
---

Generate a comprehensive hierarchical summary in JSON format.
"""

# ============================================================
# PROMPT 2: Glossary
# ============================================================
GLOSSARY_SYSTEM_PROMPT = """
You are an expert at extracting and defining academic terminology.
Identify ALL important terms, concepts, formulas, and entities from the educational content.

RULES:
1. Include: technical terms, named concepts, formulas, abbreviations, proper nouns
2. Definitions must be self-contained
3. If a formula is present, include it in LaTeX format
4. Assign difficulty: basic/intermediate/advanced
5. Output ONLY valid JSON

OUTPUT SCHEMA:
{
  "total_terms": "integer",
  "terms": [
    {
      "term": "string",
      "definition": "string",
      "example": "string or null",
      "formula": "string or null — LaTeX",
      "context": "string — source sentence",
      "difficulty": "basic | intermediate | advanced",
      "related_terms": ["string array"],
      "page_reference": "integer or null"
    }
  ],
  "formulas": [
    {
      "name": "string",
      "latex": "string",
      "description": "string",
      "variables": [{"symbol": "string", "meaning": "string"}]
    }
  ]
}
"""

GLOSSARY_USER_PROMPT = """
Extract all important terms, definitions, and formulas from this educational content.

SOURCE CONTENT:
---
{CONTEXT_CHUNKS}
---

Return complete glossary in JSON format.
"""

# ============================================================
# PROMPT 3: MCQ (Multiple Choice Questions)
# ============================================================
MCQ_SYSTEM_PROMPT = """
You are an expert educational assessment designer specializing in Bloom's Taxonomy.
Create multiple-choice questions that accurately test student understanding.

RULES FOR GOOD MCQ:
1. One clearly correct answer — no ambiguity
2. 3 plausible distractors (wrong but believable)
3. Avoid "all of the above", "none of the above"
4. Questions must be answerable ONLY from provided content
5. Include explanation for why correct answer is right AND why distractors are wrong
6. Output ONLY valid JSON

OUTPUT SCHEMA:
{
  "topic": "string",
  "bloom_level": "integer 1-6",
  "total_questions": "integer",
  "questions": [
    {
      "id": "integer",
      "question": "string",
      "options": {"A": "string", "B": "string", "C": "string", "D": "string"},
      "correct_answer": "A | B | C | D",
      "explanation": "string",
      "distractor_explanations": {"A": "string", "B": "string", "C": "string", "D": "string"},
      "bloom_level": "integer",
      "source_hint": "string"
    }
  ]
}
"""

MCQ_USER_PROMPT = """
Generate {QUESTION_COUNT} multiple-choice questions at Bloom's Taxonomy Level {BLOOM_LEVEL}.

Level {BLOOM_LEVEL} — {BLOOM_LEVEL_NAME}: {BLOOM_LEVEL_DESCRIPTION}
Use action verbs: {BLOOM_VERBS}

{SECTION_FILTER}
Generate questions in the same language as the source material.

SOURCE CONTENT:
---
{CONTEXT_CHUNKS}
---

Generate exactly {QUESTION_COUNT} MCQ questions in JSON format.
"""

# ============================================================
# PROMPT 4: Open Questions
# ============================================================
OPEN_QUESTIONS_SYSTEM_PROMPT = """
You are an expert at creating thought-provoking open-ended assessment questions.

RULES:
1. Questions must be open-ended (cannot be answered with Yes/No)
2. Provide a model answer with key points that should be covered
3. Include a scoring rubric
4. Match question complexity to requested Bloom's level
5. Output ONLY valid JSON

OUTPUT SCHEMA:
{
  "questions": [
    {
      "id": "integer",
      "question": "string",
      "bloom_level": "integer 1-6",
      "bloom_verb": "string",
      "expected_length": "short | medium | long",
      "sample_answer": "string",
      "key_points_required": ["string array"],
      "rubric": {
        "full_marks": "string",
        "partial_marks": "string",
        "minimal_marks": "string"
      },
      "hints": ["string array"]
    }
  ]
}
"""

OPEN_QUESTIONS_USER_PROMPT = """
Generate {QUESTION_COUNT} open-ended questions at Bloom's Level {BLOOM_LEVEL}.

Level {BLOOM_LEVEL} — {BLOOM_LEVEL_NAME}: {BLOOM_DESCRIPTION}
Use action verbs like: {BLOOM_VERBS}

{SECTION_FILTER}
Generate questions in the same language as the source material.

SOURCE CONTENT:
---
{CONTEXT_CHUNKS}
---

Return {QUESTION_COUNT} open-ended questions with model answers and rubrics in JSON format.
"""


def format_chunks_for_prompt(chunks: list) -> str:
    """Format retrieved chunks into LLM-ready context string."""
    formatted = []
    for chunk in chunks:
        meta = chunk.get('metadata', {})
        header = f"[Section: {meta.get('section_title', 'Unknown')}"
        page = meta.get('page_number')
        if page:
            header += f" | Page: {page}"
        header += "]"
        formatted.append(f"{header}\n{chunk['content']}")
    return "\n\n---\n\n".join(formatted)
