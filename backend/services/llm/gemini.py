"""
Gemini Provider — Google Gemini 1.5 Flash (primary LLM).
JSON Mode via response_mime_type for structured output.
"""
import logging
from .provider import BaseLLMProvider, RateLimitError

logger = logging.getLogger(__name__)


class GeminiProvider(BaseLLMProvider):
    """
    Google Gemini 1.5 Flash provider.
    - Free tier: 15 RPM, 1M TPM
    - JSON Mode: response_mime_type="application/json"
    - Context: 1M tokens (perfect for long lectures)
    """

    def __init__(self, api_key: str = None, model: str = None):
        from django.conf import settings
        import google.generativeai as genai

        _api_key = api_key or settings.GEMINI_API_KEY
        if not _api_key:
            raise ValueError("GEMINI_API_KEY is not configured")

        genai.configure(api_key=_api_key)
        self.model_name = model or settings.GEMINI_MODEL

        self.generation_config = {
            'temperature': 0.3,         # Low for factual accuracy
            'top_p': 0.95,
            'top_k': 40,
            'max_output_tokens': 4096,
            'response_mime_type': 'application/json',  # JSON mode
        }
        logger.info(f"GeminiProvider initialized: {self.model_name}")

    def generate(self, system_prompt: str, user_prompt: str) -> str:
        """Call Gemini API and return raw response text."""
        import google.generativeai as genai
        from google.api_core.exceptions import ResourceExhausted, GoogleAPIError

        try:
            model = genai.GenerativeModel(
                model_name=self.model_name,
                system_instruction=system_prompt,
                generation_config=self.generation_config,
            )
            response = model.generate_content(user_prompt)

            if not response.candidates:
                raise ValueError("Empty response from Gemini")

            return response.text

        except ResourceExhausted as e:
            logger.warning(f"Gemini rate limit hit: {e}")
            raise RateLimitError(str(e))
        except GoogleAPIError as e:
            logger.error(f"Gemini API error: {e}")
            raise
