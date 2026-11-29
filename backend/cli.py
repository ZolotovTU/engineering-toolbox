"""Local CLI: ingest knowledge, inspect embeddings/retrieval, run evals.

Run from the backend folder:

    python cli.py ingest-docs
    python cli.py embed-one "GPIO CRL modes"
    python cli.py search-docs "какие биты задают режим" --top 5
    python cli.py evals --base http://127.0.0.1:8000
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx

from llm import PolzaLlmClient
from settings import BASE_DIR, Settings
from supabase_clients import SupabaseRagStore

KNOWLEDGE_DIR = BASE_DIR.parent / "docs" / "knowledge"
SOURCES_FILE = BASE_DIR.parent / "docs" / "sources.json"
EVALS_FILE = BASE_DIR / "evals" / "cases.jsonl"
EVALS_OUT = BASE_DIR / "evals" / "results.csv"


@dataclass(frozen=True)
class Knowledge:
    library_id: str
    topic: str
    source_url: str
    source_title: str
    content: str


def parse_front_matter(path: Path) -> Knowledge:
    text = path.read_text(encoding="utf-8-sig").strip()
    if not text.startswith("---"):
        raise SystemExit(f"{path}: front matter is missing")
    _, _, rest = text.partition("---")
    meta, _, body = rest.partition("---")
    values: dict[str, str] = {}
    for line in meta.splitlines():
        name, _, value = line.partition(":")
        if name.strip():
            values[name.strip()] = value.strip()
    for key in ("library_id", "topic", "source_url"):
        if not values.get(key):
            raise SystemExit(f"{path}: {key} is missing")
    return Knowledge(
        library_id=values["library_id"],
        topic=values["topic"],
        source_url=values["source_url"],
        source_title=values.get("source_title", ""),
        content=body.strip(),
    )


def slug(topic: str) -> str:
    words = re.findall(r"[A-Za-z0-9]+", topic)
    return "-".join(word.lower() for word in words)[:48] or "topic"


def split_content(content: str, limit: int = 1900) -> list[str]:
    if len(content) <= limit:
        return [content]
    parts: list[str] = []
    current = ""
    for paragraph in content.split("\n\n"):
        candidate = f"{current}\n\n{paragraph}".strip()
        if len(candidate) > limit and current:
            parts.append(current)
            current = paragraph
        else:
            current = candidate
    if current:
        parts.append(current)
    return parts


def service_headers(settings: Settings) -> dict[str, str]:
    key = settings.supabase_service_key.strip()
    if not key:
        raise SystemExit("SUPABASE_SERVICE_KEY is required")
    return {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }


def upsert_source(
    http: httpx.Client, settings: Settings, meta: dict[str, Any], headers: dict[str, str]
) -> str:
    existing = http.get(
        "/rest/v1/doc_sources",
        params={"library_id": f"eq.{meta['library_id']}", "select": "id"},
        headers=headers,
    )
    existing.raise_for_status()
    if existing.json():
        source_id = existing.json()[0]["id"]
        response = http.patch(
            "/rest/v1/doc_sources",
            params={"id": f"eq.{source_id}"},
            headers={**headers, "Prefer": "return=minimal"},
            json={
                "title": meta["title"],
                "vendor": meta["vendor"],
                "kind": meta["kind"],
                "source_url": meta["source_url"],
                "reputation": meta.get("reputation"),
                "topics": meta.get("topics", []),
                "published": bool(meta.get("published", True)),
                "snapshot_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        response.raise_for_status()
        return source_id

    response = http.post(
        "/rest/v1/doc_sources",
        params={"select": "id"},
        headers={**headers, "Prefer": "return=representation"},
        json={
            "library_id": meta["library_id"],
            "title": meta["title"],
            "vendor": meta["vendor"],
            "kind": meta["kind"],
            "source_url": meta["source_url"],
            "reputation": meta.get("reputation"),
            "topics": meta.get("topics", []),
            "published": bool(meta.get("published", True)),
        },
    )
    response.raise_for_status()
    return response.json()[0]["id"]


def ingest(settings: Settings) -> int:
    if not KNOWLEDGE_DIR.exists():
        raise SystemExit(f"knowledge directory not found: {KNOWLEDGE_DIR}")
    entries = [parse_front_matter(path) for path in sorted(KNOWLEDGE_DIR.rglob("*.md"))]
    if not entries:
        raise SystemExit("no knowledge files found")

    manifest = json.loads(SOURCES_FILE.read_text(encoding="utf-8"))["sources"]
    by_library = {item["library_id"]: item for item in manifest}

    llm = PolzaLlmClient(settings)
    vectors = llm.embed([entry.content for entry in entries])
    print(f"embedded: {len(entries)} topics, {len(vectors[0])} dims")
    print(f"embedding usage: {llm.last_embed_usage}")

    headers = service_headers(settings)
    with httpx.Client(base_url=settings.api_url, headers=headers, timeout=60.0) as http:
        for library_id, meta in by_library.items():
            source_id = upsert_source(http, settings, meta, headers)
            http.delete(
                "/rest/v1/doc_chunks",
                params={"source_id": f"eq.{source_id}"},
                headers=headers,
            ).raise_for_status()

            rows: list[dict[str, Any]] = []
            for entry, vector in zip(entries, vectors, strict=True):
                if entry.library_id != library_id:
                    continue
                for index, part in enumerate(split_content(entry.content)):
                    chunk_id = f"{source_id}:{slug(entry.topic)}:{index}"
                    rows.append(
                        {
                            "id": chunk_id,
                            "source_id": source_id,
                            "topic": entry.topic,
                            "content": part,
                            "source_url": entry.source_url,
                            "source_title": entry.source_title,
                            "content_hash": hashlib.sha256(part.encode()).hexdigest(),
                            "embedding": "[" + ",".join(f"{value:.8f}" for value in vector) + "]",
                            "embedding_model": settings.embedding_model,
                        }
                    )

            response = http.post(
                "/rest/v1/doc_chunks",
                headers={**headers, "Prefer": "return=minimal"},
                json=rows,
            )
            response.raise_for_status()
            print(f"{library_id}: {len(rows)} chunks")

    print("OK: knowledge ingested")
    return 0


def embed_one(settings: Settings, text: str) -> int:
    llm = PolzaLlmClient(settings)
    vectors = llm.embed([text])
    vector = vectors[0]
    print(f"model: {settings.embedding_model}")
    print(f"dimensions: {len(vector)}")
    print("first 8:", [round(value, 6) for value in vector[:8]])
    print(f"usage: {llm.last_embed_usage}")
    return 0


def search_docs(settings: Settings, query: str, top: int) -> int:
    llm = PolzaLlmClient(settings)
    vector = llm.embed([query])[0]
    store = SupabaseRagStore(
        settings, access_token=settings.supabase_service_key.strip()
    )
    fragments = store.search(vector, settings.embedding_model, None, top)
    if not fragments:
        print("no fragments")
        return 0
    for fragment in fragments:
        print(
            f"{fragment['similarity']:.3f} | {fragment['library_id']} | "
            f"{fragment['topic']}"
        )
        print(f"  {(fragment['content'] or '')[:200]}")
    return 0


def evals(settings: Settings, base_url: str) -> int:
    cases = [
        json.loads(line)
        for line in EVALS_FILE.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    if not cases:
        raise SystemExit("no eval cases")

    token = sign_in(settings)
    llm = PolzaLlmClient(settings)
    rag = SupabaseRagStore(settings, access_token=settings.supabase_service_key.strip())
    rows: list[dict[str, Any]] = []

    with httpx.Client(base_url=base_url, timeout=120.0) as api:
        for case in cases:
            vector = llm.embed([case["question"]])[0]
            fragments = rag.search(
                vector, settings.embedding_model, None, settings.rag_top_k
            )
            hit = any(
                case["expected_topic"].lower() in (fragment.get("topic") or "").lower()
                for fragment in fragments
            )
            response = api.post(
                "/assist",
                headers={"Authorization": f"Bearer {token}"},
                json={"question": case["question"]},
            )
            data = (response.json().get("data") or {}) if response.status_code == 200 else {}
            answer = (data.get("answer") or "").lower()
            facts_ok = all(fact.lower() in answer for fact in case.get("expected_facts", []))
            citations_ok = bool(data.get("citations")) if not case.get("must_refuse") else not data.get("citations")
            rows.append(
                {
                    "case_id": case["id"],
                    "status": response.status_code,
                    "hit_at_5": hit,
                    "citations_ok": citations_ok,
                    "facts_ok": facts_ok,
                    "must_refuse": bool(case.get("must_refuse")),
                    "topic_top1": (fragments[0].get("topic") if fragments else None),
                }
            )
            print(
                f"{case['id']:<22} http={response.status_code} hit5={hit} "
                f"facts={facts_ok} citations={citations_ok}"
            )

    EVALS_OUT.parent.mkdir(parents=True, exist_ok=True)
    with EVALS_OUT.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    total = len(rows)
    print(f"hit@5: {sum(row['hit_at_5'] for row in rows)}/{total}")
    print(f"facts: {sum(row['facts_ok'] for row in rows)}/{total}")
    print(f"citations: {sum(row['citations_ok'] for row in rows)}/{total}")
    print(f"report: {EVALS_OUT}")
    return 0


def sign_in(settings: Settings) -> str:
    email = _env("SUPABASE_TEST_ANNA_EMAIL")
    password = _env("SUPABASE_TEST_ANNA_PASSWORD")
    response = httpx.post(
        f"{settings.api_url}/auth/v1/token",
        params={"grant_type": "password"},
        headers={
            "apikey": settings.supabase_publishable_key.strip(),
            "Content-Type": "application/json",
        },
        json={"email": email, "password": password},
        timeout=20.0,
    )
    if response.status_code != 200:
        raise SystemExit(f"sign-in failed: {response.status_code}")
    return response.json()["access_token"]


def _env(name: str) -> str:
    for line in (BASE_DIR / ".env").read_text(encoding="utf-8-sig").splitlines():
        if line.startswith(f"{name}="):
            return line.partition("=")[2].strip()
    return ""


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="PROBE backend CLI")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("ingest-docs")
    embed_parser = sub.add_parser("embed-one")
    embed_parser.add_argument("text")
    search_parser = sub.add_parser("search-docs")
    search_parser.add_argument("query")
    search_parser.add_argument("--top", type=int, default=5)
    evals_parser = sub.add_parser("evals")
    evals_parser.add_argument("--base", default="http://127.0.0.1:8000")

    args = parser.parse_args()
    settings = Settings()
    if args.command == "ingest-docs":
        return ingest(settings)
    if args.command == "embed-one":
        return embed_one(settings, args.text)
    if args.command == "search-docs":
        return search_docs(settings, args.query, args.top)
    if args.command == "evals":
        return evals(settings, args.base)
    parser.print_help()
    return 2


if __name__ == "__main__":
    sys.exit(main())
