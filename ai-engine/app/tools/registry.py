"""Registered tool definitions. An agent can only use a tool that is both
granted for the execution (enabled in its immutable version snapshot) AND
registered here. Everything else is reported as unavailable; nothing is
resolved by name at run time."""

import asyncio
import ipaddress
import json
import socket
from dataclasses import dataclass
from typing import Any, Awaitable, Callable
from urllib.parse import urljoin, urlparse

import httpx

from app.tools import builtin, calculator


class ToolError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class ToolDefinition:
    key: str
    name: str
    description: str
    parameters: dict[str, Any]
    timeout_s: float
    max_output_chars: int
    handler: Callable[[dict[str, Any]], Awaitable[str]]

    def spec(self) -> dict[str, Any]:
        return {"name": self.key, "description": self.description, "parameters": self.parameters}


async def _calculator(args: dict[str, Any]) -> str:
    expression = args.get("expression")
    if set(args) - {"expression"}:
        raise ToolError("TOOL_INVALID_ARGUMENTS", "Only 'expression' is accepted")
    try:
        return calculator.evaluate(expression)  # type: ignore[arg-type]
    except calculator.CalculatorError as exc:
        raise ToolError("TOOL_INVALID_ARGUMENTS", str(exc)) from exc


async def _json_transform(args: dict[str, Any]) -> str:
    data = args.get("data")
    path = args.get("path")
    if not isinstance(path, str):
        raise ToolError("TOOL_INVALID_ARGUMENTS", "'path' must be a string")
    cur: Any = data
    for part in [p for p in path.split(".") if p]:
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        elif isinstance(cur, list) and part.isdigit() and 0 <= int(part) < len(cur):
            cur = cur[int(part)]
        else:
            cur = None
            break
    return json.dumps(cur, ensure_ascii=False)


def _is_private_ip(addr: str) -> bool:
    ip = ipaddress.ip_address(addr.split("%")[0])
    return ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast


async def _validate_public_url(raw_url: str, allowed_domains: list[str] | None = None) -> str:
    parsed = urlparse(raw_url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ToolError("TOOL_INVALID_ARGUMENTS", "URL must use http or https with a valid host")
    host = parsed.hostname.lower()
    if host == "localhost" or host.endswith(".local") or host.endswith(".internal"):
        raise ToolError("SSRF_BLOCKED", "Private or local hostnames are blocked")
    if allowed_domains:
        if not any(host == d.lower() or host.endswith("." + d.lower()) for d in allowed_domains):
            raise ToolError("DOMAIN_NOT_ALLOWED", f"Host '{host}' is not in the domain allowlist")
    try:
        ipaddress.ip_address(host)
        if _is_private_ip(host):
            raise ToolError("SSRF_BLOCKED", "Private IP addresses are blocked")
    except ValueError:
        infos = await asyncio.to_thread(socket.getaddrinfo, host, None)
        for info in infos:
            if _is_private_ip(info[4][0]):
                raise ToolError("SSRF_BLOCKED", "Resolved private IP address is blocked")
    return raw_url


async def _http_request(args: dict[str, Any]) -> str:
    url = args.get("url")
    if not isinstance(url, str):
        raise ToolError("TOOL_INVALID_ARGUMENTS", "'url' must be a string")
    allowed = args.get("allowedDomains")
    if allowed is not None and not isinstance(allowed, list):
        raise ToolError("TOOL_INVALID_ARGUMENTS", "'allowedDomains' must be a list of strings")
    await _validate_public_url(url, allowed)
    method = str(args.get("method") or "GET").upper()
    if method not in ("GET", "POST"):
        raise ToolError("TOOL_INVALID_ARGUMENTS", "Only GET and POST are supported")
    async with httpx.AsyncClient(timeout=10.0, follow_redirects=False) as client:
        res = await client.request(method, url, json=args.get("body") if method == "POST" else None)
    body_bytes = res.content[:1_048_576]
    return json.dumps({"status": res.status_code, "body": body_bytes.decode("utf-8", errors="replace")})


async def _file_reader(args: dict[str, Any]) -> str:
    import os
    content = args.get("content")
    if not isinstance(content, str):
        raise ToolError("TOOL_INVALID_ARGUMENTS", "'content' must be a string")
    if len(content.encode("utf-8")) > 5 * 1024 * 1024:
        raise ToolError("FILE_TOO_LARGE", "File exceeds the 5 MB limit")
    filename = str(args.get("filename") or "document.txt")
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ("", ".txt", ".csv", ".vtt", ".md", ".pdf", ".docx"):
        raise ToolError("UNSUPPORTED_FILE_TYPE", f"Unsupported file extension '{ext}'. Use TXT, CSV, VTT, PDF, or DOCX.")
    return json.dumps({"filename": filename, "bytes": len(content.encode("utf-8")), "text": content[:50_000]})


async def _web_search(args: dict[str, Any]) -> str:
    import os
    query = args.get("query")
    if not isinstance(query, str) or not query.strip():
        raise ToolError("TOOL_INVALID_ARGUMENTS", "'query' must be a non-empty string")
    tavily_key = os.getenv("TAVILY_API_KEY", "").strip()
    serper_key = os.getenv("SERPER_API_KEY", "").strip()
    if tavily_key:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(
                "https://api.tavily.com/search",
                json={"api_key": tavily_key, "query": query.strip(), "max_results": 5},
            )
        if res.status_code >= 400:
            raise ToolError("SEARCH_FAILED", f"Tavily search returned HTTP {res.status_code}")
        data = res.json()
        return json.dumps({"provider": "tavily", "results": data.get("results", [])[:5]})
    if serper_key:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(
                "https://google.serper.dev/search",
                headers={"X-API-KEY": serper_key, "Content-Type": "application/json"},
                json={"q": query.strip(), "num": 5},
            )
        if res.status_code >= 400:
            raise ToolError("SEARCH_FAILED", f"Serper search returned HTTP {res.status_code}")
        data = res.json()
        return json.dumps({"provider": "serper", "results": data.get("organic", [])[:5]})
    raise ToolError(
        "SEARCH_NOT_CONFIGURED",
        "Web search is not configured. Add a free TAVILY_API_KEY or SERPER_API_KEY to ai-engine/.env.",
    )


def _builtin(fn: Callable[[dict[str, Any]], dict[str, Any]]) -> Callable[[dict[str, Any]], Awaitable[str]]:
    async def handler(args: dict[str, Any]) -> str:
        try:
            return json.dumps(fn(args), ensure_ascii=False)
        except builtin.BuiltinToolError as exc:
            raise ToolError("TOOL_INVALID_ARGUMENTS", str(exc)) from exc

    return handler


READABLE_TYPES = ("text/html", "application/xhtml+xml", "text/plain", "application/json", "text/markdown", "text/xml", "application/xml")
MAX_PAGE_BYTES = 1_048_576
MAX_PAGE_TEXT_CHARS = 20_000
MAX_REDIRECTS = 3


async def _fetch_page(url: str) -> httpx.Response:
    """One GET without following redirects; split out so tests can replace it."""
    async with httpx.AsyncClient(timeout=10.0, follow_redirects=False) as client:
        return await client.get(url, headers={"User-Agent": "agent-web-reader/1.0", "Accept": "text/html,text/plain;q=0.9,*/*;q=0.1"})


async def _read_web_page(args: dict[str, Any]) -> str:
    if set(args) - {"url"}:
        raise ToolError("TOOL_INVALID_ARGUMENTS", "Only 'url' is accepted")
    url = args.get("url")
    if not isinstance(url, str) or not url.strip():
        raise ToolError("TOOL_INVALID_ARGUMENTS", "'url' must be a web address")
    url = url.strip()
    res: httpx.Response | None = None
    # Every hop is checked again, so a public page cannot redirect to a private address.
    for _ in range(MAX_REDIRECTS + 1):
        await _validate_public_url(url)
        try:
            res = await _fetch_page(url)
        except httpx.HTTPError as exc:
            raise ToolError("PAGE_UNREACHABLE", "The page could not be reached") from exc
        location = res.headers.get("location")
        if res.status_code in (301, 302, 303, 307, 308) and location:
            url = urljoin(url, location)
            res = None
            continue
        break
    if res is None:
        raise ToolError("TOO_MANY_REDIRECTS", f"The page redirected more than {MAX_REDIRECTS} times")
    if res.status_code >= 400:
        raise ToolError("PAGE_UNREACHABLE", f"The page answered with HTTP {res.status_code}")
    content_type = res.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type and content_type not in READABLE_TYPES:
        raise ToolError("UNSUPPORTED_CONTENT", f"This address is not a readable page (it is {content_type})")
    raw = res.content[:MAX_PAGE_BYTES].decode(res.encoding or "utf-8", errors="replace")
    if content_type in ("text/html", "application/xhtml+xml", ""):
        title, text = builtin.html_to_text(raw)
    else:
        title, text = "", raw.strip()
    truncated = len(text) > MAX_PAGE_TEXT_CHARS
    return json.dumps(
        {"url": url, "title": title, "text": text[:MAX_PAGE_TEXT_CHARS], "truncated": truncated}, ensure_ascii=False
    )


REGISTRY: dict[str, ToolDefinition] = {
    "calculator": ToolDefinition(
        key="calculator",
        name="Calculator",
        description="Evaluate an arithmetic expression (numbers, + - * / // % ** and parentheses).",
        parameters={
            "type": "object",
            "properties": {"expression": {"type": "string", "maxLength": calculator.MAX_EXPRESSION_CHARS}},
            "required": ["expression"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=1_000,
        handler=_calculator,
    ),
    "json_transform": ToolDefinition(
        key="json_transform",
        name="JSON Transform",
        description="Extract a value from a JSON object using a dot-separated path.",
        parameters={
            "type": "object",
            "properties": {
                "data": {"type": "object"},
                "path": {"type": "string", "maxLength": 200},
            },
            "required": ["data", "path"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=10_000,
        handler=_json_transform,
    ),
    "http_request": ToolDefinition(
        key="http_request",
        name="HTTP Request",
        description="Make a public HTTP GET/POST request with SSRF protection, 10s timeout, and 1 MB limit.",
        parameters={
            "type": "object",
            "properties": {
                "url": {"type": "string", "maxLength": 500},
                "method": {"type": "string", "enum": ["GET", "POST"]},
                "allowedDomains": {"type": "array", "items": {"type": "string"}},
                "body": {"type": "object"},
            },
            "required": ["url"],
            "additionalProperties": False,
        },
        timeout_s=10.0,
        max_output_chars=50_000,
        handler=_http_request,
    ),
    "file_reader": ToolDefinition(
        key="file_reader",
        name="File Reader",
        description="Read text/CSV/VTT content safely (max 5 MB limit).",
        parameters={
            "type": "object",
            "properties": {
                "content": {"type": "string"},
                "filename": {"type": "string", "maxLength": 200},
            },
            "required": ["content"],
            "additionalProperties": False,
        },
        timeout_s=5.0,
        max_output_chars=50_000,
        handler=_file_reader,
    ),
    "web_search": ToolDefinition(
        key="web_search",
        name="Web Search",
        description="Search the web for company facts using a configured free-tier provider (Tavily/Serper).",
        parameters={
            "type": "object",
            "properties": {
                "query": {"type": "string", "maxLength": 300},
            },
            "required": ["query"],
            "additionalProperties": False,
        },
        timeout_s=10.0,
        max_output_chars=20_000,
        handler=_web_search,
    ),
    "date_time": ToolDefinition(
        key="date_time",
        name="Date and time",
        description=(
            "Get today's date and the current time, count the days between two dates, or add days to a date. "
            "Use operation 'now' (optional utcOffset such as +05:30), 'difference' (from, to) or 'add' (date, days). "
            "Dates are written YYYY-MM-DD."
        ),
        parameters={
            "type": "object",
            "properties": {
                "operation": {"type": "string", "enum": ["now", "difference", "add"]},
                "utcOffset": {"type": "string", "maxLength": 6},
                "from": {"type": "string", "maxLength": 10},
                "to": {"type": "string", "maxLength": 10},
                "date": {"type": "string", "maxLength": 10},
                "days": {"type": "integer"},
            },
            "required": ["operation"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=1_000,
        handler=_builtin(builtin.date_time),
    ),
    "text_stats": ToolDefinition(
        key="text_stats",
        name="Text counter",
        description="Count the characters, words, sentences and paragraphs in a text and estimate its reading time.",
        parameters={
            "type": "object",
            "properties": {"text": {"type": "string", "maxLength": builtin.MAX_TEXT_CHARS}},
            "required": ["text"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=1_000,
        handler=_builtin(builtin.text_stats),
    ),
    "unit_convert": ToolDefinition(
        key="unit_convert",
        name="Unit converter",
        description=(
            "Convert a number between units of length, mass, volume, area, time, speed, data size or temperature, "
            "for example 5 km to mi or 72 f to c."
        ),
        parameters={
            "type": "object",
            "properties": {
                "value": {"type": "number"},
                "from": {"type": "string", "maxLength": 20},
                "to": {"type": "string", "maxLength": 20},
            },
            "required": ["value", "from", "to"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=2_000,
        handler=_builtin(builtin.unit_convert),
    ),
    "split_bill": ToolDefinition(
        key="split_bill",
        name="Bill splitter",
        description=(
            "Work out what each person owes on a shared bill, including items only some people had, tax and tip. "
            "Call it once with the whole bill; the shares it returns always add up to the bill total."
        ),
        parameters={
            "type": "object",
            "properties": {
                "people": {
                    "type": "array",
                    "items": {"type": "string", "maxLength": 60},
                    "description": "One different name per person. Use Person 1, Person 2 and so on when no names are given.",
                },
                "itemsTotal": {
                    "type": "number",
                    "description": "Total of all items before tax and tip, including the items listed in notSharedByAll.",
                },
                "notSharedByAll": {
                    "type": "array",
                    "description": "Only the items that some people did not have.",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string", "maxLength": 80},
                            "amount": {"type": "number", "description": "Price of the whole item, not per person."},
                            "sharedBy": {"type": "array", "items": {"type": "string", "maxLength": 60}},
                        },
                        "required": ["name", "amount", "sharedBy"],
                    },
                },
                "taxPercent": {"type": "number"},
                "tipPercent": {"type": "number"},
                "otherCharges": {"type": "number", "description": "Tax, tip or fees given as an amount instead of a percentage."},
            },
            "required": ["people", "itemsTotal"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=6_000,
        handler=_builtin(builtin.split_bill),
    ),
    "stock_plan": ToolDefinition(
        key="stock_plan",
        name="Stock planner",
        description=(
            "Work out, for every item, the days of stock left, the last safe order date and how much to order. "
            "Call it once with all items. It knows today's date, and returns the most urgent item first."
        ),
        parameters={
            "type": "object",
            "properties": {
                "items": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string", "maxLength": 80},
                            "unit": {"type": "string", "maxLength": 20, "description": "Such as kg or bottles."},
                            "stock": {"type": "number", "description": "How much is left now."},
                            "soldPerDay": {"type": "number"},
                            "deliveryDays": {"type": "number", "description": "Only if this item's supplier differs."},
                        },
                        "required": ["name", "stock", "soldPerDay"],
                    },
                },
                "deliveryDays": {"type": "number", "description": "Days the supplier takes to deliver."},
                "coverDays": {"type": "number", "description": "How many days the order should last after it arrives. 14 if not given."},
                "utcOffset": {"type": "string", "description": "Such as +05:30 for India."},
            },
            "required": ["items"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=8_000,
        handler=_builtin(builtin.stock_plan),
    ),
    "invoice_check": ToolDefinition(
        key="invoice_check",
        name="Invoice checker",
        description=(
            "Recalculate a whole invoice at once: every line, the subtotal, the GST split (CGST and SGST in one state, "
            "IGST between states) and the grand total, and compare them with the stated amounts. "
            "Call it once with all lines. Leave out stated amounts the invoice does not show."
        ),
        parameters={
            "type": "object",
            "properties": {
                "lines": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string", "maxLength": 120},
                            "quantity": {"type": "number"},
                            "rate": {"type": "number", "description": "Price of one."},
                            "stated": {"type": "number", "description": "The line total exactly as written on the invoice, even if it is wrong. -1 if none is written."},
                            "taxRate": {"type": "number", "description": "Percent, only if this line differs."},
                        },
                        "required": ["name", "quantity", "rate", "stated"],
                    },
                },
                "taxRate": {"type": "number", "description": "Total GST in percent, such as 18."},
                "supplierState": {"type": "string", "maxLength": 60},
                "buyerState": {"type": "string", "maxLength": 60},
                "statedSubtotal": {"type": "number"},
                "statedTax": {"type": "number", "description": "All tax together."},
                "statedTotal": {"type": "number"},
                "gstin": {"type": "string", "maxLength": 20},
            },
            "required": ["lines"],
            "additionalProperties": False,
        },
        timeout_s=2.0,
        max_output_chars=16_000,
        handler=_builtin(builtin.invoice_check),
    ),
    "read_web_page": ToolDefinition(
        key="read_web_page",
        name="Web page reader",
        description="Open a public web page by its address and return its title and readable text.",
        parameters={
            "type": "object",
            "properties": {"url": {"type": "string", "maxLength": 500}},
            "required": ["url"],
            "additionalProperties": False,
        },
        timeout_s=25.0,
        max_output_chars=MAX_PAGE_TEXT_CHARS + 1_000,
        handler=_read_web_page,
    ),
}


def tools_needing_setup() -> list[str]:
    """Registered tools that cannot work until the server is given a key."""
    import os

    search_ready = bool(os.getenv("TAVILY_API_KEY", "").strip() or os.getenv("SERPER_API_KEY", "").strip())
    return [] if search_ready else ["web_search"]


def resolve_grants(granted_keys: list[str]) -> tuple[dict[str, ToolDefinition], list[str]]:
    """Split granted tool keys into usable definitions and unsupported keys."""
    usable: dict[str, ToolDefinition] = {}
    unavailable: list[str] = []
    for key in dict.fromkeys(granted_keys):
        if key in REGISTRY:
            usable[key] = REGISTRY[key]
        else:
            unavailable.append(key)
    return usable, unavailable


async def invoke(tool: ToolDefinition, arguments: Any) -> str:
    if not isinstance(arguments, dict):
        raise ToolError("TOOL_INVALID_ARGUMENTS", "Tool arguments must be an object")
    try:
        output = await asyncio.wait_for(tool.handler(arguments), timeout=tool.timeout_s)
    except asyncio.TimeoutError as exc:
        raise ToolError("TOOL_TIMEOUT", f"{tool.name} timed out") from exc
    if len(output) > tool.max_output_chars:
        output = output[: tool.max_output_chars] + " [truncated]"
    return output
