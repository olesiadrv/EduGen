"""
LLM Provider abstraction layer.
BaseLLMProvider + RetryableLLMProvider with fallback support.
"""
import json
import time
import re
import logging
from abc import ABC, abstractmethod
from typing import Optional

logger = logging.getLogger(__name__)


class BaseLLMProvider(ABC):
    """Abstract base for all LLM providers."""

    @abstractmethod
    def generate(self, system_prompt: str, user_prompt: str) -> str:
        """Generate raw text response."""
        pass

    def generate_structured(
        self, system_prompt: str, user_prompt: str
    ) -> dict:
        """Generate and parse as JSON. Handled by RetryableLLMProvider."""
        raise NotImplementedError


class RetryableLLMProvider:
    """
    LLM provider wrapper with:
    - JSON parsing with multiple strategies
    - Retry logic (max 3 attempts)
    - Automatic fallback to secondary provider
    """

    MAX_RETRIES = 3
    RETRY_DELAYS = [2, 5, 15]  # seconds

    def __init__(self, primary: BaseLLMProvider, fallback: Optional[BaseLLMProvider] = None):
        self.primary = primary
        self.fallback = fallback

    def generate_structured(self, system_prompt: str, user_prompt: str) -> dict:
        """
        Generate structured JSON response with retry and fallback.
        """
        provider = self.primary
        last_error = None

        for attempt in range(self.MAX_RETRIES):
            try:
                raw_response = provider.generate(system_prompt, user_prompt)
                parsed = self._parse_json_safely(raw_response)

                if parsed is not None:
                    logger.info(f"LLM response parsed successfully (attempt {attempt + 1})")
                    return parsed
                else:
                    # Ask LLM to fix its response
                    logger.warning(f"Invalid JSON on attempt {attempt + 1}, retrying...")
                    user_prompt = (
                        f"Your previous response was not valid JSON.\n\n"
                        f"Please try again and ensure your response is ONLY valid JSON "
                        f"matching the required schema.\n\n"
                        f"Original request:\n{user_prompt}"
                    )

            except RateLimitError:
                logger.warning("Rate limit hit, switching to fallback provider")
                if self.fallback and provider is self.primary:
                    provider = self.fallback
                    return self.generate_structured(system_prompt, user_prompt)
                time.sleep(self.RETRY_DELAYS[min(attempt, len(self.RETRY_DELAYS) - 1)])

            except Exception as e:
                last_error = str(e)
                logger.error(f"LLM API error attempt {attempt + 1}: {e}")
                if attempt < self.MAX_RETRIES - 1:
                    time.sleep(self.RETRY_DELAYS[min(attempt, len(self.RETRY_DELAYS) - 1)])

        # Try fallback provider as last resort
        if self.fallback and provider is self.primary:
            logger.warning("Primary failed, trying fallback provider")
            fallback_wrapper = RetryableLLMProvider(self.fallback)
            return fallback_wrapper.generate_structured(system_prompt, user_prompt)

        raise GenerationError(f"LLM generation failed after {self.MAX_RETRIES} attempts: {last_error}")

    def _parse_json_safely(self, text: str) -> Optional[dict]:
        """
        Parse JSON from LLM response using multiple strategies:
        1. Direct JSON parse
        2. Extract from markdown code block
        3. Find JSON object/array in text
        """
        if not text:
            return None

        # Strategy 1: direct parse
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass

        # Strategy 2: extract from ```json ... ``` block
        match = re.search(r'```(?:json)?\s*([\s\S]+?)\s*```', text)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                pass

        # Strategy 3: find first { ... } or [ ... ] block
        match = re.search(r'(\{[\s\S]+\}|\[[\s\S]+\])', text)
        if match:
            try:
                return json.loads(match.group())
            except json.JSONDecodeError:
                pass

        return None


class RateLimitError(Exception):
    pass


class GenerationError(Exception):
    pass
