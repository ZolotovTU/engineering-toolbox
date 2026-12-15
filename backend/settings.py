"""Application settings from environment. Secrets never leave the backend."""

from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    # Absolute path: the API must load .env regardless of the current directory.
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")

    supabase_url: str = ""
    # Publishable (anon) key: safe to put in the browser, still required here
    # for the Auth endpoint and PostgREST `apikey` header.
    supabase_publishable_key: str = ""
    # Service role key: only for local CLI (ingestion, seeds). Never in the API.
    supabase_service_key: str = ""

    cors_origins: str = "http://localhost:3000"

    # polza.ai is OpenAI-compatible: one key for chat and embeddings.
    polza_api_key: str = ""
    polza_base_url: str = "https://polza.ai/api/v1"

    llm_model: str = ""
    llm_fallback_model: str = ""
    llm_max_tokens: int = 500
    ai_total_timeout_seconds: int = 25
    ai_max_attempts: int = 3
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1536
    rag_top_k: int = 5
    ai_rate_limit_per_hour: int = 20

    # Schematic check (vision): limits match docs/schematic-check/PLAN.md.
    schematic_model: str = "deepseek/deepseek-v4.1-flash-1214"
    schematic_fallback_model: str = "qwen/qwen4-35b-a3b"
    schematic_reasoning_effort: str = "none"
    schematic_max_tokens: int = 1000
    schematic_daily_checks: int = 3
    schematic_daily_tokens: int = 25_000
    schematic_global_daily_tokens: int = 1_000_000
    schematic_global_daily_cost_rub: float = 500.0
    schematic_max_image_bytes: int = 3 * 1024 * 1024
    schematic_max_side: int = 4096
    schematic_max_pixels: int = 12_000_000
    schematic_timeout_seconds: int = 50
    schematic_rate_limit_seconds: int = 20
    schematic_prompt_version: str = "schematic-v1"
    schematic_price_input_per_m: float = 9.6956
    schematic_price_output_per_m: float = 12.1195

    @property
    def api_url(self) -> str:
        return self.supabase_url.rstrip("/")

    @property
    def allowed_origins(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]
