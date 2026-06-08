"""
Groq Provider — Llama 3.1 (fallback LLM).
Fastest inference available for free. JSON mode supported.
"""
import logging
from .provider import BaseLLMProvider, RateLimitError

logger = logging.getLogger(__name__)


class GroqProvider(BaseLLMProvider):
    """
    Groq API with Llama 3.1 8B Instant.
    - Free tier: 30 RPM, 14,400 req/day
    - JSON mode: response_format={"type": "json_object"}
    - Context: 128K tokens
    """

    def __init__(self, api_key: str = None, model: str = None):
        from django.conf import settings
        from groq import Groq

        _api_key = api_key or settings.GROQ_API_KEY
        if not _api_key:
            raise ValueError("GROQ_API_KEY is not configured")

        self.client = Groq(api_key=_api_key)
        self.model = model or settings.GROQ_MODEL
        logger.info(f"GroqProvider initialized: {self.model}")

    def generate(self, system_prompt: str, user_prompt: str) -> str:
        """Call Groq API and return raw response text."""
        from groq import RateLimitError as GroqRateLimitError

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {'role': 'system', 'content': system_prompt},
                    {'role': 'user', 'content': user_prompt},
                ],
                max_tokens=4096,
                temperature=0.3,
                response_format={'type': 'json_object'},  # JSON mode
            )
            return response.choices[0].message.content

        except GroqRateLimitError as e:
            logger.warning(f"Groq rate limit hit: {e}")
            raise RateLimitError(str(e))
        except Exception as e:
            logger.error(f"Groq API error: {e}")
            raise


def get_llm_provider():
    """
    Factory function: returns a RetryableLLMProvider
    with Gemini as primary and Groq as fallback.
    """
    from services.llm.provider import RetryableLLMProvider
    from django.conf import settings

    primary = None
    fallback = None

    if settings.GEMINI_API_KEY:
        try:
            primary = GeminiProvider()
        except Exception as e:
            logger.warning(f"Could not initialize Gemini: {e}")

    if settings.GROQ_API_KEY:
        try:
            fallback = GroqProvider()
        except Exception as e:
            logger.warning(f"Could not initialize Groq: {e}")

    if primary is None and fallback is None:
        raise ValueError("No LLM providers configured. Set GEMINI_API_KEY or GROQ_API_KEY.")

    if primary is None:
        # Use Groq as primary if Gemini unavailable
        primary, fallback = fallback, None

    return RetryableLLMProvider(primary=primary, fallback=fallback)
