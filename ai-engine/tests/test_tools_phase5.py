import asyncio
import json

import pytest

from app.tools.registry import REGISTRY, ToolError, invoke


def test_json_transform_extracts_nested_paths():
    tool = REGISTRY["json_transform"]
    out = asyncio.run(
        invoke(tool, {"data": {"user": {"items": [{"id": 42}]}}, "path": "user.items.0.id"})
    )
    assert json.loads(out) == 42


def test_http_request_blocks_ssrf_and_disallowed_domains():
    tool = REGISTRY["http_request"]
    with pytest.raises(ToolError) as err1:
        asyncio.run(invoke(tool, {"url": "http://127.0.0.1:8000/secret"}))
    assert err1.value.code == "SSRF_BLOCKED"

    with pytest.raises(ToolError) as err2:
        asyncio.run(invoke(tool, {"url": "http://169.254.169.254/latest/meta-data"}))
    assert err2.value.code == "SSRF_BLOCKED"

    with pytest.raises(ToolError) as err3:
        asyncio.run(
            invoke(tool, {"url": "https://example.com/api", "allowedDomains": ["api.github.com"]})
        )
    assert err3.value.code == "DOMAIN_NOT_ALLOWED"


def test_file_reader_and_web_search_tools(monkeypatch):
    fr = REGISTRY["file_reader"]
    res = json.loads(asyncio.run(invoke(fr, {"content": "a,b\n1,2", "filename": "test.csv"})))
    assert res["filename"] == "test.csv"
    assert "1,2" in res["text"]

    with pytest.raises(ToolError) as bad_ext:
        asyncio.run(invoke(fr, {"content": "x", "filename": "bad.exe"}))
    assert bad_ext.value.code == "UNSUPPORTED_FILE_TYPE"

    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    monkeypatch.delenv("SERPER_API_KEY", raising=False)
    ws = REGISTRY["web_search"]
    with pytest.raises(ToolError) as no_key:
        asyncio.run(invoke(ws, {"query": "Razorpay"}))
    assert no_key.value.code == "SEARCH_NOT_CONFIGURED"
