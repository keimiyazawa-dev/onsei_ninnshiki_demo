from services import rag


def test_load_knowledge_returns_chunks():
    chunks = rag.load_knowledge()
    assert len(chunks) > 0
    assert all(chunk.source_file for chunk in chunks)


def test_search_finds_fee_related_knowledge():
    rag.load_knowledge()
    results = rag.search("手数料が心配です")
    assert len(results) > 0
    assert any("fees" in chunk.source_file for chunk in results)


def test_search_finds_competitor_knowledge():
    rag.load_knowledge()
    results = rag.search("他の銀行と比べてどうですか")
    assert len(results) > 0
    assert any("competitor" in chunk.source_file for chunk in results)


def test_search_returns_empty_for_unrelated_query():
    rag.load_knowledge()
    results = rag.search("xyzabc123")
    assert results == []
