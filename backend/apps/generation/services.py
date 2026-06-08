"""
GenerationService — orchestrates content generation using RAG + LLM.
"""
import time
import logging
from .models import GenerationSession, GenerationResult
from .prompts import (
    SUMMARY_SYSTEM_PROMPT, SUMMARY_USER_PROMPT,
    GLOSSARY_SYSTEM_PROMPT, GLOSSARY_USER_PROMPT,
    MCQ_SYSTEM_PROMPT, MCQ_USER_PROMPT,
    OPEN_QUESTIONS_SYSTEM_PROMPT, OPEN_QUESTIONS_USER_PROMPT,
    BLOOM_LEVELS, format_chunks_for_prompt
)

logger = logging.getLogger(__name__)


class GenerationService:
    """
    Orchestrates the full generation pipeline:
    1. Retrieve relevant chunks (SmartRetriever)
    2. Build appropriate prompt
    3. Call LLM with retry + fallback
    4. Validate and store result
    """

    def __init__(self):
        from services.rag.retriever import SmartRetriever
        from services.llm.groq_client import get_llm_provider
        self.retriever = SmartRetriever()
        self.llm = get_llm_provider()

    def generate(self, session: GenerationSession) -> GenerationResult:
        """Main entry: execute generation and save result."""
        start_time = time.time()
        config = session.config
        document_id = str(session.document_id)
        gen_type = session.generation_type

        logger.info(f"Starting generation: {gen_type} for document {document_id}")

        # 1. Retrieve relevant context
        chunks = self._retrieve_chunks(gen_type, document_id, config)
        if not chunks:
            raise ValueError("No relevant content found in document.")

        # 2. Build prompt
        system_prompt, user_prompt = self._build_prompt(gen_type, config, chunks)

        # 3. Call LLM
        result_json = self.llm.generate_structured(system_prompt, user_prompt)

        # 4. Calculate time
        elapsed_ms = int((time.time() - start_time) * 1000)

        # 5. Save result
        result = GenerationResult.objects.create(
            session=session,
            content=result_json,
            generation_time_ms=elapsed_ms,
        )

        return result

    def _retrieve_chunks(self, gen_type: str, document_id: str, config: dict) -> list:
        """Route to appropriate retrieval strategy."""
        section_filter = config.get('section_filter')
        if gen_type == GenerationSession.GenerationType.SUMMARY:
            return self.retriever.retrieve_for_summary(document_id, section_filter)
        elif gen_type == GenerationSession.GenerationType.GLOSSARY:
            return self.retriever.retrieve_for_glossary(document_id)
        else:
            return self.retriever.retrieve_for_questions(document_id, config)

    def _build_prompt(self, gen_type: str, config: dict, chunks: list) -> tuple[str, str]:
        """Build system + user prompt for the given generation type."""
        context_text = format_chunks_for_prompt(chunks)
        section_filter = config.get('section_filter', '')
        section_filter_str = f"Focus ONLY on content related to: {section_filter}" if section_filter else ''

        if gen_type == GenerationSession.GenerationType.SUMMARY:
            user_prompt = SUMMARY_USER_PROMPT.format(
                SECTION_FILTER=section_filter_str,
                CONTEXT_CHUNKS=context_text,
            )
            return SUMMARY_SYSTEM_PROMPT, user_prompt

        elif gen_type == GenerationSession.GenerationType.GLOSSARY:
            user_prompt = GLOSSARY_USER_PROMPT.format(
                CONTEXT_CHUNKS=context_text,
            )
            return GLOSSARY_SYSTEM_PROMPT, user_prompt

        elif gen_type == GenerationSession.GenerationType.MCQ:
            bloom_level = config.get('bloom_level', 2)
            bloom_info = BLOOM_LEVELS.get(bloom_level, BLOOM_LEVELS[2])
            user_prompt = MCQ_USER_PROMPT.format(
                QUESTION_COUNT=config.get('question_count', 10),
                BLOOM_LEVEL=bloom_level,
                BLOOM_LEVEL_NAME=bloom_info['name'],
                BLOOM_LEVEL_DESCRIPTION=bloom_info['description'],
                BLOOM_VERBS=', '.join(bloom_info['verbs']),
                SECTION_FILTER=section_filter_str,
                CONTEXT_CHUNKS=context_text,
            )
            return MCQ_SYSTEM_PROMPT, user_prompt

        elif gen_type == GenerationSession.GenerationType.OPEN_QUESTIONS:
            bloom_level = config.get('bloom_level', 3)
            bloom_info = BLOOM_LEVELS.get(bloom_level, BLOOM_LEVELS[3])
            user_prompt = OPEN_QUESTIONS_USER_PROMPT.format(
                QUESTION_COUNT=config.get('question_count', 5),
                BLOOM_LEVEL=bloom_level,
                BLOOM_LEVEL_NAME=bloom_info['name'],
                BLOOM_DESCRIPTION=bloom_info['description'],
                BLOOM_VERBS=', '.join(bloom_info['verbs']),
                SECTION_FILTER=section_filter_str,
                CONTEXT_CHUNKS=context_text,
            )
            return OPEN_QUESTIONS_SYSTEM_PROMPT, user_prompt

        raise ValueError(f"Unknown generation type: {gen_type}")
