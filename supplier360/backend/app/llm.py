"""Optional language-model narrative. Off unless ANTHROPIC_API_KEY is set; the statistics never depend on it."""
import json
import logging
from typing import Any

from .config import config

log = logging.getLogger(__name__)

SYSTEM = """You help public procurement officers in Rwanda read supplier performance figures.
Write 120 to 180 words of plain English in two short paragraphs: first what the figures show, then what the officer could
check or discuss with the supplier. Use only the figures supplied. Do not infer causes that the figures do not show.
Do not recommend awarding, excluding, blacklisting or sanctioning anyone, and do not judge legal eligibility: people decide that.
Call the company "the supplier". Return plain text without headings or lists."""


class NarrativeError(RuntimeError):
    pass


def connected() -> bool:
    return bool(config.anthropic_api_key)


def narrative(figures: dict[str, Any]) -> str:
    """Send figures only. The caller must not include names, identifiers or contact details."""
    if not connected():
        raise NarrativeError("The language-model service is not connected.")
    import anthropic

    client = anthropic.Anthropic(api_key=config.anthropic_api_key, timeout=90.0)
    try:
        reply = client.beta.messages.create(
            model=config.ai_model, max_tokens=8000, system=SYSTEM, output_config={"effort": "low"},
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            messages=[{"role": "user", "content": json.dumps(figures, default=str)}],
        )
    except anthropic.AuthenticationError as e:
        raise NarrativeError("The AI service rejected the API key.") from e
    except anthropic.RateLimitError as e:
        raise NarrativeError("The AI service is busy. Try again in a minute.") from e
    except anthropic.APIStatusError as e:
        log.warning("AI service returned %s", e.status_code)
        raise NarrativeError(f"The AI service returned an error ({e.status_code}).") from e
    except anthropic.APIConnectionError as e:
        raise NarrativeError("The AI service could not be reached.") from e
    text = "\n\n".join(b.text for b in reply.content if b.type == "text").strip()
    if reply.stop_reason != "end_turn" or not text:
        raise NarrativeError("The AI service did not return a usable summary.")
    return text
