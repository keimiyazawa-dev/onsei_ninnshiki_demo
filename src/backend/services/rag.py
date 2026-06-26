import re
from dataclasses import dataclass
from pathlib import Path

KNOWLEDGE_DIR = Path(__file__).resolve().parent.parent / "knowledge"
CHUNK_MAX_CHARS = 500

_SOURCE_TYPE_MAP = {
    "products": "product",
    "faq": "faq",
    "talk-scripts": "talk_script",
}

_chunks: list["KnowledgeChunk"] = []


@dataclass
class KnowledgeChunk:
    id: str
    source_file: str
    source_type: str
    title: str
    content: str
    keywords: list[str]


def get_chunks() -> list[KnowledgeChunk]:
    return list(_chunks)


def load_knowledge() -> list[KnowledgeChunk]:
    global _chunks
    _chunks = []

    if not KNOWLEDGE_DIR.exists():
        return _chunks

    for md_path in sorted(KNOWLEDGE_DIR.rglob("*.md")):
        rel_path = md_path.relative_to(KNOWLEDGE_DIR).as_posix()
        source_type = _detect_source_type(rel_path)
        text = md_path.read_text(encoding="utf-8")
        file_keywords = _extract_file_keywords(text)
        sections = _split_sections(text)

        for index, (title, body) in enumerate(sections):
            for part_index, content in enumerate(_split_content(body)):
                chunk_id = f"{rel_path}#{index}:{part_index}"
                _chunks.append(
                    KnowledgeChunk(
                        id=chunk_id,
                        source_file=rel_path,
                        source_type=source_type,
                        title=title,
                        content=content,
                        keywords=file_keywords,
                    )
                )

    return _chunks


def search(query: str, top_n: int = 5) -> list[KnowledgeChunk]:
    if not _chunks:
        load_knowledge()

    if not query.strip():
        return []

    scored = [(chunk, _score_chunk(chunk, query)) for chunk in _chunks]
    scored = [(chunk, score) for chunk, score in scored if score > 0]
    scored.sort(key=lambda item: item[1], reverse=True)
    return [chunk for chunk, _ in scored[:top_n]]


def _detect_source_type(rel_path: str) -> str:
    top_dir = rel_path.split("/")[0]
    return _SOURCE_TYPE_MAP.get(top_dir, "product")


def _extract_file_keywords(text: str) -> list[str]:
    match = re.search(r"\*\*キーワード\*\*:\s*(.+)", text)
    if not match:
        return []
    return [kw.strip() for kw in re.split(r"[,、]", match.group(1)) if kw.strip()]


def _split_sections(text: str) -> list[tuple[str, str]]:
    parts = re.split(r"(?=^##\s+)", text, flags=re.MULTILINE)
    sections: list[tuple[str, str]] = []

    for part in parts:
        part = part.strip()
        if not part:
            continue
        lines = part.splitlines()
        if lines[0].startswith("## "):
            title = lines[0].lstrip("# ").strip()
            body = "\n".join(lines[1:]).strip()
        else:
            title = lines[0].lstrip("# ").strip() if lines[0].startswith("# ") else "概要"
            body = part
        if body:
            sections.append((title, body))

    return sections or [("概要", text.strip())]


def _split_content(body: str) -> list[str]:
    if len(body) <= CHUNK_MAX_CHARS:
        return [body]

    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", body) if p.strip()]
    chunks: list[str] = []
    current = ""

    for paragraph in paragraphs:
        if len(paragraph) > CHUNK_MAX_CHARS:
            if current:
                chunks.append(current.strip())
                current = ""
            for i in range(0, len(paragraph), CHUNK_MAX_CHARS):
                chunks.append(paragraph[i : i + CHUNK_MAX_CHARS])
            continue

        candidate = f"{current}\n\n{paragraph}".strip() if current else paragraph
        if len(candidate) <= CHUNK_MAX_CHARS:
            current = candidate
        else:
            if current:
                chunks.append(current.strip())
            current = paragraph

    if current:
        chunks.append(current.strip())

    return chunks


def _score_chunk(chunk: KnowledgeChunk, query: str) -> int:
    score = 0
    for keyword in chunk.keywords:
        if keyword and keyword in query:
            score += 3
    for token in re.findall(r"[\w\u3040-\u30ff\u4e00-\u9fff]+", query):
        if len(token) >= 2 and token in chunk.content:
            score += 1
        if len(token) >= 2 and token in chunk.title:
            score += 2
    return score
