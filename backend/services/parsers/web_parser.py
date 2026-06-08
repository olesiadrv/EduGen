"""
Web Parser — fetches URL and extracts main content.
Uses httpx + BeautifulSoup4 to strip navigation, footer, ads.
"""
import logging
import re

logger = logging.getLogger(__name__)

# Tags to completely remove
REMOVE_TAGS = ['nav', 'footer', 'header', 'aside', 'script', 'style',
               'advertisement', 'ads', 'cookie', 'popup']

# CSS selectors for main content (priority order)
CONTENT_SELECTORS = [
    'article', 'main', '[role="main"]',
    '.content', '.article', '.post', '.entry',
    '#content', '#main', '#article',
]


class WebParser:
    """
    Fetches a web page and extracts meaningful text content.
    Removes navigation, ads, scripts, and other noise.
    """

    TIMEOUT = 30  # seconds
    MAX_CONTENT_LENGTH = 500_000  # 500KB

    def parse(self, url: str) -> tuple[str, dict]:
        import httpx
        from bs4 import BeautifulSoup

        headers = {
            'User-Agent': 'Mozilla/5.0 (compatible; EduGen/1.0; educational content scraper)',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'uk,en;q=0.8',
        }

        try:
            with httpx.Client(timeout=self.TIMEOUT, follow_redirects=True) as client:
                response = client.get(url, headers=headers)
                response.raise_for_status()
        except httpx.TimeoutException:
            raise ValueError(f"Timeout while fetching URL: {url}")
        except httpx.HTTPError as e:
            raise ValueError(f"HTTP error while fetching URL: {e}")

        content_type = response.headers.get('content-type', '')
        if 'text/html' not in content_type and 'text/plain' not in content_type:
            raise ValueError(f"URL does not return HTML content (got: {content_type})")

        soup = BeautifulSoup(response.text, 'lxml')

        # Extract title
        title = ''
        if soup.title:
            title = soup.title.get_text(strip=True)

        # Remove noise elements
        for tag_name in REMOVE_TAGS:
            for tag in soup.find_all(tag_name):
                tag.decompose()
        for tag in soup.find_all(class_=re.compile(r'nav|footer|sidebar|ad|cookie|popup', re.I)):
            tag.decompose()

        # Find main content area
        content_element = None
        for selector in CONTENT_SELECTORS:
            content_element = soup.select_one(selector)
            if content_element:
                break

        if not content_element:
            content_element = soup.body or soup

        # Extract text preserving some structure
        text_parts = []
        for element in content_element.find_all(['h1', 'h2', 'h3', 'h4', 'p', 'li', 'blockquote']):
            text = element.get_text(separator=' ', strip=True)
            if not text or len(text) < 10:
                continue

            tag = element.name
            if tag in ['h1', 'h2']:
                text_parts.append(f"\n## {text}\n")
            elif tag in ['h3', 'h4']:
                text_parts.append(f"\n### {text}\n")
            elif tag == 'blockquote':
                text_parts.append(f"> {text}")
            else:
                text_parts.append(text)

        full_text = '\n'.join(text_parts)
        full_text = re.sub(r'\n{3,}', '\n\n', full_text).strip()

        metadata = {
            'parser': 'WebParser',
            'url': url,
            'title': title,
            'total_pages': 1,
        }

        logger.info(f"Web page parsed: {url} — {len(full_text)} chars")
        return full_text, metadata
