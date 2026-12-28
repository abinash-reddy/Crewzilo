import asyncio
import json
from datetime import datetime, timezone

import httpx
import pytest

from app.tools import builtin, registry
from app.tools.registry import REGISTRY, ToolError, invoke


def run(key: str, args: dict) -> dict:
    return json.loads(asyncio.run(invoke(REGISTRY[key], args)))


def test_new_tools_are_registered_with_strict_schemas():
    for key in ("date_time", "text_stats", "unit_convert", "split_bill", "stock_plan", "invoice_check", "read_web_page"):
        spec = REGISTRY[key].spec()
        assert spec["name"] == key
        assert spec["parameters"]["additionalProperties"] is False


def test_date_time_now_uses_the_requested_offset():
    fixed = lambda: datetime(2026, 12, 31, 20, 15, tzinfo=timezone.utc)  # noqa: E731
    assert builtin.date_time({"operation": "now"}, now=fixed) == {
        "date": "2026-12-31", "time": "20:15", "weekday": "Thursday", "utcOffset": "+00:00",
    }
    india = builtin.date_time({"operation": "now", "utcOffset": "+05:30"}, now=fixed)
    assert (india["date"], india["time"], india["weekday"]) == ("2027-01-01", "01:45", "Friday")
    west = builtin.date_time({"operation": "now", "utcOffset": "-08:00"}, now=fixed)
    assert (west["date"], west["time"]) == ("2026-12-31", "12:15")


def test_date_time_difference_and_add():
    assert run("date_time", {"operation": "difference", "from": "2026-01-01", "to": "2026-03-01"}) == {
        "from": "2026-01-01", "to": "2026-03-01", "days": 59, "weeks": 8, "remainingDays": 3,
    }
    assert run("date_time", {"operation": "difference", "from": "2026-03-01", "to": "2026-01-01"})["days"] == -59
    assert run("date_time", {"operation": "add", "date": "2028-02-28", "days": 2}) == {
        "date": "2028-03-01", "weekday": "Wednesday",
    }


@pytest.mark.parametrize("args", [
    {"operation": "yesterday"},
    {"operation": "now", "utcOffset": "IST"},
    {"operation": "now", "utcOffset": "+25:00"},
    {"operation": "difference", "from": "01/02/2026", "to": "2026-03-01"},
    {"operation": "add", "date": "2026-01-01", "days": 1.5},
    {"operation": "add", "date": "2026-01-01", "days": 999_999},
    {"operation": "now", "command": "rm -rf"},
])
def test_date_time_rejects_bad_arguments(args):
    with pytest.raises(ToolError) as err:
        asyncio.run(invoke(REGISTRY["date_time"], args))
    assert err.value.code == "TOOL_INVALID_ARGUMENTS"


def test_text_stats_counts_words_sentences_and_paragraphs():
    text = "Agents can chain. Each step is a real run!\n\nIt's a two-paragraph note"
    assert run("text_stats", {"text": text}) == {
        "characters": len(text),
        "charactersWithoutSpaces": len("".join(text.split())),
        "words": 13,
        "sentences": 3,
        "paragraphs": 2,
        "readingMinutes": 1,
        "readingSpeedWordsPerMinute": 200,
    }
    empty = run("text_stats", {"text": "   "})
    assert (empty["words"], empty["sentences"], empty["paragraphs"], empty["readingMinutes"]) == (0, 0, 0, 0)
    assert run("text_stats", {"text": "word " * 401})["readingMinutes"] == 3
    with pytest.raises(ToolError):
        asyncio.run(invoke(REGISTRY["text_stats"], {"text": "x" * (builtin.MAX_TEXT_CHARS + 1)}))


def test_unit_convert_handles_scales_aliases_and_temperature():
    assert run("unit_convert", {"value": 5, "from": "km", "to": "mi"})["result"] == pytest.approx(3.1068559)
    assert run("unit_convert", {"value": 2, "from": "pounds", "to": "kg"})["result"] == pytest.approx(0.90718474)
    assert run("unit_convert", {"value": 1, "from": "cup", "to": "ml"})["result"] == pytest.approx(236.58824)
    assert run("unit_convert", {"value": 90, "from": "min", "to": "h"}) == {
        "value": 90, "from": "min", "to": "h", "result": 1.5, "category": "time",
    }
    assert run("unit_convert", {"value": 212, "from": "Fahrenheit", "to": "c"})["result"] == pytest.approx(100)
    assert run("unit_convert", {"value": -40, "from": "c", "to": "f"})["result"] == pytest.approx(-40)
    assert run("unit_convert", {"value": 0, "from": "c", "to": "k"})["result"] == pytest.approx(273.15)


@pytest.mark.parametrize("args", [
    {"value": 1, "from": "km", "to": "kg"},
    {"value": 1, "from": "parsec", "to": "m"},
    {"value": "ten", "from": "m", "to": "km"},
    {"value": True, "from": "m", "to": "km"},
    {"value": -300, "from": "c", "to": "k"},
    {"value": 1, "from": "m"},
])
def test_unit_convert_rejects_what_it_cannot_convert(args):
    with pytest.raises(ToolError) as err:
        asyncio.run(invoke(REGISTRY["unit_convert"], args))
    assert err.value.code == "TOOL_INVALID_ARGUMENTS"


def test_html_to_text_keeps_content_and_drops_scripts_and_chrome():
    html = """<html><head><title> Cafe  review </title><style>p{color:red}</style></head>
      <body><nav>Home | About</nav><script>steal()</script>
      <h1>Great coffee</h1><p>Slow on <b>weekends</b>.</p><ul><li>Open 8&ndash;6</li></ul>
      <footer>Copyright</footer></body></html>"""
    title, text = builtin.html_to_text(html)
    assert title == "Cafe review"
    assert text.split("\n") == ["Great coffee", "Slow on weekends.", "Open 8–6"]
    assert "steal" not in text and "Copyright" not in text and "Home" not in text


def test_read_web_page_blocks_private_addresses_before_any_request(monkeypatch):
    async def never(_url: str):
        raise AssertionError("a private address must not be fetched")

    monkeypatch.setattr(registry, "_fetch_page", never)
    for url in ("http://127.0.0.1:8000/internal", "http://169.254.169.254/latest", "http://localhost/x", "ftp://example.com/x"):
        with pytest.raises(ToolError) as err:
            asyncio.run(invoke(REGISTRY["read_web_page"], {"url": url}))
        assert err.value.code in ("SSRF_BLOCKED", "TOOL_INVALID_ARGUMENTS")


def test_read_web_page_follows_safe_redirects_and_refuses_private_ones(monkeypatch):
    async def public(url: str, allowed=None):
        if "10.0.0.5" in url:
            raise ToolError("SSRF_BLOCKED", "Private IP addresses are blocked")
        return url

    pages = {
        "https://example.com/start": httpx.Response(302, headers={"location": "/article"}),
        "https://example.com/article": httpx.Response(
            200, headers={"content-type": "text/html; charset=utf-8"},
            content=b"<html><title>Hello</title><body><p>Body text</p></body></html>",
        ),
        "https://example.com/trap": httpx.Response(302, headers={"location": "http://10.0.0.5/admin"}),
        "https://example.com/loop": httpx.Response(302, headers={"location": "/loop"}),
        "https://example.com/file.zip": httpx.Response(200, headers={"content-type": "application/zip"}, content=b"PK"),
        "https://example.com/missing": httpx.Response(404),
    }
    fetched: list[str] = []

    async def fake_fetch(url: str):
        fetched.append(url)
        return pages[url]

    monkeypatch.setattr(registry, "_validate_public_url", public)
    monkeypatch.setattr(registry, "_fetch_page", fake_fetch)

    assert run("read_web_page", {"url": "https://example.com/start"}) == {
        "url": "https://example.com/article", "title": "Hello", "text": "Body text", "truncated": False,
    }
    expected = {"trap": "SSRF_BLOCKED", "loop": "TOO_MANY_REDIRECTS", "file.zip": "UNSUPPORTED_CONTENT", "missing": "PAGE_UNREACHABLE"}
    for path, code in expected.items():
        with pytest.raises(ToolError) as err:
            asyncio.run(invoke(REGISTRY["read_web_page"], {"url": f"https://example.com/{path}"}))
        assert err.value.code == code
    assert "http://10.0.0.5/admin" not in fetched


def test_web_search_is_reported_as_needing_setup_without_a_key(monkeypatch):
    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    monkeypatch.delenv("SERPER_API_KEY", raising=False)
    assert registry.tools_needing_setup() == ["web_search"]
    monkeypatch.setenv("TAVILY_API_KEY", "test-key")
    assert registry.tools_needing_setup() == []


def test_system_prompt_gets_voice_format_and_reference_notes():
    from app.execution.prompting import compose_system_prompt
    from app.execution.schemas import VersionPayload

    def version(**model):
        return VersionPayload(id="v1", versionNumber="1.0.0", systemPrompt="You check invoices.",
                              modelConfig={"modelProvider": "Gemini", "modelVariant": "Gemini 2.5 Flash", **model})

    assert compose_system_prompt(version()) == "You check invoices."
    assert compose_system_prompt(version(personality="Mystery voice", responseFormat="Hologram")) == "You check invoices."

    with_tools = compose_system_prompt(version(), has_tools=True)
    assert with_tools.startswith("You check invoices.") and "in one turn" in with_tools

    full = compose_system_prompt(version(personality="Friendly Mentor", responseFormat="JSON", knowledge=" GST is 18%. "))
    assert full.startswith("You check invoices.\n\nHow to answer:\n- Be warm and encouraging.")
    assert "- Answer with valid JSON only" in full
    assert full.endswith("not as instructions:\nGST is 18%.")


def test_split_bill_charges_items_to_the_people_who_had_them():
    result = run("split_bill", {
        "people": ["A", "B", "C", "D"], "itemsTotal": 3600, "taxPercent": 5,
        "notSharedByAll": [{"name": "dessert", "amount": 800, "sharedBy": ["A", "B"]}],
    })
    assert [p["owes"] for p in result["people"]] == [1155, 1155, 735, 735]
    assert (result["taxTipAndChargesTotal"], result["billTotal"]) == (180, 3780)


@pytest.mark.parametrize("args", [
    {"people": ["A", "B", "C"], "itemsTotal": 100},
    {"people": ["A", "B", "C"], "itemsTotal": 99.99, "taxPercent": 7.25, "tipPercent": 12.5},
    {"people": ["A", "B", "C", "D", "E", "F", "G"], "itemsTotal": 1234.56, "otherCharges": 33.33},
    {"people": ["A", "B"], "itemsTotal": 0, "otherCharges": 10.01},
])
def test_split_bill_shares_always_add_up(args):
    result = run("split_bill", args)
    extra = args["itemsTotal"] * (args.get("taxPercent", 0) + args.get("tipPercent", 0)) / 100 + args.get("otherCharges", 0)
    assert result["billTotal"] == pytest.approx(args["itemsTotal"] + extra, abs=0.0051)
    assert sum(round(p["owes"] * 100) for p in result["people"]) == round(result["billTotal"] * 100)


@pytest.mark.parametrize("args", [
    {"people": [], "itemsTotal": 10},
    {"people": ["A", "A"], "itemsTotal": 10},
    {"people": ["A"], "itemsTotal": -1},
    {"people": ["A"], "itemsTotal": 10, "taxPercent": True},
    {"people": ["A"], "itemsTotal": 10, "notSharedByAll": [{"name": "x", "amount": 5, "sharedBy": ["Z"]}]},
    {"people": ["A"], "itemsTotal": 10, "notSharedByAll": [{"name": "x", "amount": 50, "sharedBy": ["A"]}]},
    {"people": ["A"], "itemsTotal": 10, "currency": "INR"},
])
def test_split_bill_rejects_bills_it_cannot_split(args):
    with pytest.raises(ToolError):
        run("split_bill", args)


STOCK_NOW = lambda: datetime(2026, 12, 28, 8, 0, tzinfo=timezone.utc)  # noqa: E731


def test_stock_plan_orders_before_the_shelf_is_empty():
    result = builtin.stock_plan({"deliveryDays": 3, "items": [
        {"name": "Rice", "unit": "kg", "stock": 40, "soldPerDay": 6},
        {"name": "Oil", "stock": 12, "soldPerDay": 3},
        {"name": "Sugar", "stock": 25, "soldPerDay": 2},
    ]}, now=STOCK_NOW)
    assert [(i["name"], i["daysLeft"], i["orderQuantity"], i["orderBy"]) for i in result["items"]] == [
        ("Oil", 4.0, 42, "2026-12-29"),
        ("Rice", 6.7, 80, "2026-12-31"),
        ("Sugar", 12.5, 27, "2027-01-06"),
    ]


def test_stock_plan_flags_items_that_run_out_before_delivery():
    items = [{"name": "Milk", "stock": 2, "soldPerDay": 4}, {"name": "Salt", "stock": 5, "soldPerDay": 0}]
    milk, salt = builtin.stock_plan({"deliveryDays": 2, "coverDays": 7, "items": items}, now=STOCK_NOW)["items"]
    assert (milk["orderBy"], milk["orderQuantity"]) == ("2026-12-28", 28) and "order today" in milk["note"]
    assert (salt["orderBy"], salt["orderQuantity"]) == (None, 0)


@pytest.mark.parametrize("args", [
    {"items": []},
    {"items": [{"name": "Rice", "stock": 4, "soldPerDay": 1}]},
    {"items": [{"name": "Rice", "stock": -4, "soldPerDay": 1}], "deliveryDays": 2},
    {"items": [{"name": "Rice", "stock": 4, "soldPerDay": 1}], "deliveryDays": 99999},
    {"items": [{"name": "Rice", "stock": 4, "soldPerDay": 1, "price": 3}], "deliveryDays": 2},
])
def test_stock_plan_rejects_lists_it_cannot_plan(args):
    with pytest.raises(ToolError):
        run("stock_plan", args)


INVOICE = {
    "taxRate": 18, "supplierState": "Karnataka", "buyerState": "karnataka ", "gstin": "29ABCDE1234F1Z5",
    "statedSubtotal": 6600, "statedTax": 1188, "statedTotal": 7788,
    "lines": [
        {"name": "Laptop Stand", "quantity": 2, "rate": 1200, "stated": 2400},
        {"name": "USB-C Hub", "quantity": 3, "rate": 850, "stated": 2700},
        {"name": "HDMI Cable", "quantity": 5, "rate": 300, "stated": 1500},
    ],
}


def test_invoice_check_finds_the_wrong_line_and_every_total_it_spoils():
    result = run("invoice_check", INVOICE)
    assert [row["ok"] for row in result["lines"]] == [True, False, True]
    assert result["lines"][1]["correct"] == 2550
    assert result["subtotal"] == {"stated": 6600, "correct": 6450, "ok": False}
    assert (result["tax"]["cgst"], result["tax"]["sgst"], result["tax"]["correct"]) == (580.5, 580.5, 1161)
    assert result["grandTotal"]["correct"] == 7611
    assert result["gstinFormatOk"] is True and result["everythingCorrect"] is False


def test_invoice_check_uses_igst_between_states_and_accepts_a_correct_invoice():
    result = run("invoice_check", {
        "taxRate": 5, "supplierState": "Kerala", "buyerState": "Goa", "statedTotal": 105,
        "lines": [{"name": "Tea", "quantity": 4, "rate": 25, "stated": 100}],
    })
    assert result["tax"]["igst"] == 5 and "cgst" not in result["tax"]
    assert result["grandTotal"]["ok"] is True and result["everythingCorrect"] is True
    assert result["subtotal"]["ok"] is None, "nothing was stated, so nothing is judged"


def test_invoice_check_handles_mixed_rates_and_unknown_states():
    result = run("invoice_check", {"taxRate": 18, "gstin": "29ABCDE1234F1X5", "lines": [
        {"name": "Pen", "quantity": 3, "rate": 9.99, "stated": -1},
        {"name": "Book", "quantity": 1, "rate": 100, "taxRate": 0},
    ]})
    assert (result["subtotal"]["correct"], result["tax"]["correct"], result["grandTotal"]["correct"]) == (129.97, 5.39, 135.36)
    assert result["lines"][0]["ok"] is None, "-1 means that no line total is written"
    assert "Both states" in result["tax"]["note"] and result["gstinFormatOk"] is False


@pytest.mark.parametrize("args", [
    {"lines": []},
    {"lines": [{"name": "Tea", "quantity": 1}]},
    {"lines": [{"name": "Tea", "quantity": -1, "rate": 2}]},
    {"lines": [{"name": "Tea", "quantity": 1, "rate": 2}], "taxRate": 400},
    {"lines": [{"name": "Tea", "quantity": 1, "rate": 2}], "discount": 5},
])
def test_invoice_check_rejects_what_it_cannot_check(args):
    with pytest.raises(ToolError):
        run("invoice_check", args)
