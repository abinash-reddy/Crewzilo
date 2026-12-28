"""Small built-in tools that need no key and run no user code.

Each function takes already-parsed arguments and returns a JSON-serialisable
dict, or raises `BuiltinToolError` with a message the model can act on.
Nothing here reads files, opens sockets or evaluates expressions.
"""

import math
import re
from datetime import date, datetime, timedelta, timezone
from fractions import Fraction
from html.parser import HTMLParser
from typing import Any, Callable

MAX_TEXT_CHARS = 50_000
MAX_DAY_SHIFT = 36_500
READING_WORDS_PER_MINUTE = 200
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


class BuiltinToolError(ValueError):
    pass


def _only(args: dict[str, Any], allowed: set[str]) -> None:
    extra = set(args) - allowed
    if extra:
        raise BuiltinToolError(f"Unknown argument: {sorted(extra)[0]}")


# ---------------------------------------------------------------------------
# Date and time
# ---------------------------------------------------------------------------

_OFFSET = re.compile(r"^([+-])(\d{2}):(\d{2})$")


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_offset(raw: Any) -> timezone:
    if raw is None:
        return timezone.utc
    match = _OFFSET.match(raw) if isinstance(raw, str) else None
    if not match:
        raise BuiltinToolError("'utcOffset' must look like +05:30 or -08:00")
    hours, minutes = int(match.group(2)), int(match.group(3))
    if hours > 14 or minutes > 59:
        raise BuiltinToolError("'utcOffset' is out of range")
    delta = timedelta(hours=hours, minutes=minutes)
    return timezone(delta if match.group(1) == "+" else -delta)


def _parse_date(raw: Any, name: str) -> date:
    if not isinstance(raw, str):
        raise BuiltinToolError(f"'{name}' must be a date such as 2026-03-31")
    try:
        return date.fromisoformat(raw.strip())
    except ValueError as exc:
        raise BuiltinToolError(f"'{name}' must be a date such as 2026-03-31") from exc


def date_time(args: dict[str, Any], now: Callable[[], datetime] = _utc_now) -> dict[str, Any]:
    _only(args, {"operation", "utcOffset", "from", "to", "date", "days"})
    operation = args.get("operation")
    if operation == "now":
        tz = _parse_offset(args.get("utcOffset"))
        local = now().astimezone(tz)
        return {
            "date": local.date().isoformat(),
            "time": local.strftime("%H:%M"),
            "weekday": WEEKDAYS[local.weekday()],
            "utcOffset": args.get("utcOffset") or "+00:00",
        }
    if operation == "difference":
        start, end = _parse_date(args.get("from"), "from"), _parse_date(args.get("to"), "to")
        days = (end - start).days
        return {"from": start.isoformat(), "to": end.isoformat(), "days": days,
                "weeks": abs(days) // 7, "remainingDays": abs(days) % 7}
    if operation == "add":
        start = _parse_date(args.get("date"), "date")
        days = args.get("days")
        if isinstance(days, bool) or not isinstance(days, int) or abs(days) > MAX_DAY_SHIFT:
            raise BuiltinToolError(f"'days' must be a whole number between -{MAX_DAY_SHIFT} and {MAX_DAY_SHIFT}")
        try:
            result = start + timedelta(days=days)
        except OverflowError as exc:
            raise BuiltinToolError("The resulting date is out of range") from exc
        return {"date": result.isoformat(), "weekday": WEEKDAYS[result.weekday()]}
    raise BuiltinToolError("'operation' must be one of: now, difference, add")


# ---------------------------------------------------------------------------
# Text statistics
# ---------------------------------------------------------------------------

_WORD = re.compile(r"[^\W_]+(?:['’-][^\W_]+)*", re.UNICODE)
_SENTENCE_END = re.compile(r"[.!?।]+(?=\s|$)")


def text_stats(args: dict[str, Any]) -> dict[str, Any]:
    _only(args, {"text"})
    text = args.get("text")
    if not isinstance(text, str):
        raise BuiltinToolError("'text' must be a string")
    if len(text) > MAX_TEXT_CHARS:
        raise BuiltinToolError(f"'text' is longer than {MAX_TEXT_CHARS} characters")
    words = len(_WORD.findall(text))
    stripped = text.strip()
    sentences = len(_SENTENCE_END.findall(stripped))
    if stripped and not _SENTENCE_END.search(stripped[-1:]):
        sentences += 1  # a last sentence without closing punctuation still counts
    paragraphs = len([p for p in re.split(r"\n\s*\n", stripped) if p.strip()])
    return {
        "characters": len(text),
        "charactersWithoutSpaces": len(re.sub(r"\s", "", text)),
        "words": words,
        "sentences": sentences,
        "paragraphs": paragraphs,
        "readingMinutes": math.ceil(words / READING_WORDS_PER_MINUTE) if words else 0,
        "readingSpeedWordsPerMinute": READING_WORDS_PER_MINUTE,
    }


# ---------------------------------------------------------------------------
# Unit conversion
# ---------------------------------------------------------------------------

# Every unit as a multiple of its category's base unit.
_UNITS: dict[str, dict[str, float]] = {
    "length": {"mm": 0.001, "cm": 0.01, "m": 1.0, "km": 1000.0, "in": 0.0254, "ft": 0.3048, "yd": 0.9144, "mi": 1609.344},
    "mass": {"mg": 0.000001, "g": 0.001, "kg": 1.0, "t": 1000.0, "oz": 0.028349523125, "lb": 0.45359237},
    "volume": {"ml": 0.001, "l": 1.0, "tsp": 0.00492892159375, "tbsp": 0.01478676478125, "cup": 0.2365882365,
               "floz": 0.0295735295625, "pt": 0.473176473, "gal": 3.785411784},
    "area": {"sqm": 1.0, "sqkm": 1_000_000.0, "sqft": 0.09290304, "acre": 4046.8564224, "ha": 10_000.0},
    "time": {"s": 1.0, "min": 60.0, "h": 3600.0, "day": 86_400.0, "week": 604_800.0},
    "data": {"b": 1.0, "kb": 1000.0, "mb": 1_000_000.0, "gb": 1_000_000_000.0, "tb": 1_000_000_000_000.0},
    "speed": {"mps": 1.0, "kmh": 1000.0 / 3600.0, "mph": 1609.344 / 3600.0, "knot": 1852.0 / 3600.0},
}
_TEMPERATURE = ("c", "f", "k")
_ALIASES = {
    "meter": "m", "meters": "m", "metre": "m", "metres": "m", "kilometer": "km", "kilometers": "km",
    "kilometre": "km", "kilometres": "km", "centimeter": "cm", "centimeters": "cm", "millimeter": "mm",
    "inch": "in", "inches": "in", "foot": "ft", "feet": "ft", "yard": "yd", "yards": "yd", "mile": "mi", "miles": "mi",
    "gram": "g", "grams": "g", "kilogram": "kg", "kilograms": "kg", "tonne": "t", "tonnes": "t",
    "ounce": "oz", "ounces": "oz", "pound": "lb", "pounds": "lb", "lbs": "lb",
    "milliliter": "ml", "milliliters": "ml", "millilitre": "ml", "liter": "l", "liters": "l", "litre": "l",
    "litres": "l", "teaspoon": "tsp", "tablespoon": "tbsp", "cups": "cup", "gallon": "gal", "gallons": "gal",
    "pint": "pt", "pints": "pt", "hectare": "ha", "hectares": "ha", "acres": "acre",
    "second": "s", "seconds": "s", "sec": "s", "minute": "min", "minutes": "min", "hour": "h", "hours": "h",
    "hr": "h", "days": "day", "weeks": "week",
    "celsius": "c", "fahrenheit": "f", "kelvin": "k", "°c": "c", "°f": "f",
    "km/h": "kmh", "kph": "kmh", "m/s": "mps", "knots": "knot",
    "byte": "b", "bytes": "b", "kilobyte": "kb", "megabyte": "mb", "gigabyte": "gb", "terabyte": "tb",
}


def supported_units() -> dict[str, list[str]]:
    return {**{cat: sorted(units) for cat, units in _UNITS.items()}, "temperature": list(_TEMPERATURE)}


def _unit(raw: Any, name: str) -> str:
    if not isinstance(raw, str) or not raw.strip():
        raise BuiltinToolError(f"'{name}' must be a unit such as km or lb")
    key = raw.strip().lower()
    return _ALIASES.get(key, key)


def _category(unit: str) -> str | None:
    if unit in _TEMPERATURE:
        return "temperature"
    return next((cat for cat, units in _UNITS.items() if unit in units), None)


def _round(value: float) -> float:
    """Eight significant digits: enough for everyday units, no float noise."""
    return float(f"{value:.8g}") if math.isfinite(value) else value


def unit_convert(args: dict[str, Any]) -> dict[str, Any]:
    _only(args, {"value", "from", "to"})
    value = args.get("value")
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise BuiltinToolError("'value' must be a number")
    source, target = _unit(args.get("from"), "from"), _unit(args.get("to"), "to")
    cat_from, cat_to = _category(source), _category(target)
    if cat_from is None or cat_to is None:
        unknown = source if cat_from is None else target
        raise BuiltinToolError(f"Unknown unit '{unknown}'. Supported units: {supported_units()}")
    if cat_from != cat_to:
        raise BuiltinToolError(f"Cannot convert {cat_from} ({source}) to {cat_to} ({target})")
    if cat_from == "temperature":
        kelvin = value + 273.15 if source == "c" else (value - 32) * 5 / 9 + 273.15 if source == "f" else float(value)
        if kelvin < 0:
            raise BuiltinToolError("That temperature is below absolute zero")
        result = kelvin - 273.15 if target == "c" else (kelvin - 273.15) * 9 / 5 + 32 if target == "f" else kelvin
    else:
        result = value * _UNITS[cat_from][source] / _UNITS[cat_from][target]
    return {"value": value, "from": source, "to": target, "result": _round(result), "category": cat_from}


# ---------------------------------------------------------------------------
# Splitting a bill
# ---------------------------------------------------------------------------

MAX_BILL_PEOPLE = 30
MAX_BILL_ITEMS = 50


def _money(raw: Any, name: str) -> Fraction:
    if isinstance(raw, bool) or not isinstance(raw, (int, float)) or not math.isfinite(raw) or not 0 <= raw <= 1e12:
        raise BuiltinToolError(f"'{name}' must be a number that is not negative")
    return Fraction(str(raw))


def _to_cents(shares: list[Fraction]) -> list[int]:
    """Rounds to 0.01 so that the rounded shares still add up to the rounded total."""
    exact = [s * 100 for s in shares]
    cents = [math.floor(c) for c in exact]
    missing = math.floor(sum(exact) + Fraction(1, 2)) - sum(cents)
    by_remainder = sorted(range(len(exact)), key=lambda i: exact[i] - cents[i], reverse=True)
    for i in by_remainder[:missing]:
        cents[i] += 1
    return cents


def split_bill(args: dict[str, Any]) -> dict[str, Any]:
    _only(args, {"people", "itemsTotal", "notSharedByAll", "taxPercent", "tipPercent", "otherCharges"})
    people = args.get("people")
    if (not isinstance(people, list) or not 1 <= len(people) <= MAX_BILL_PEOPLE
            or not all(isinstance(p, str) and p.strip() for p in people) or len(set(people)) != len(people)):
        raise BuiltinToolError(f"'people' must list 1 to {MAX_BILL_PEOPLE} different names, such as Person 1, Person 2")
    items_total = _money(args.get("itemsTotal"), "itemsTotal")
    special = args.get("notSharedByAll") or []
    if not isinstance(special, list) or len(special) > MAX_BILL_ITEMS:
        raise BuiltinToolError(f"'notSharedByAll' must be a list of at most {MAX_BILL_ITEMS} items")

    subtotals = {p: Fraction(0) for p in people}
    special_total = Fraction(0)
    for item in special:
        if not isinstance(item, dict):
            raise BuiltinToolError("Each item in 'notSharedByAll' needs 'name', 'amount' and 'sharedBy'")
        _only(item, {"name", "amount", "sharedBy"})
        amount, sharers = _money(item.get("amount"), "amount"), item.get("sharedBy")
        if not isinstance(sharers, list) or not sharers or len(set(map(str, sharers))) != len(sharers):
            raise BuiltinToolError("'sharedBy' must list the people who had the item")
        for name in sharers:
            if name not in subtotals:
                raise BuiltinToolError(f"'{name}' is in 'sharedBy' but not in 'people'")
            subtotals[name] += amount / len(sharers)
        special_total += amount
    if special_total > items_total:
        raise BuiltinToolError("The items not shared by all add up to more than 'itemsTotal', which must include them")
    for p in people:
        subtotals[p] += (items_total - special_total) / len(people)

    percent = _money(args.get("taxPercent", 0), "taxPercent") + _money(args.get("tipPercent", 0), "tipPercent")
    extra = items_total * percent / 100 + _money(args.get("otherCharges", 0), "otherCharges")
    # Tax, tip and charges follow what each person had; an all-zero bill is split evenly.
    extras = {p: extra * subtotals[p] / items_total if items_total else extra / len(people) for p in people}
    owes = _to_cents([subtotals[p] + extras[p] for p in people])
    return {
        "people": [
            {"name": p, "items": round(float(subtotals[p]), 2), "taxTipAndCharges": round(float(extras[p]), 2), "owes": c / 100}
            for p, c in zip(people, owes)
        ],
        "itemsTotal": float(items_total),
        "taxTipAndChargesTotal": round(float(extra), 2),
        "billTotal": sum(owes) / 100,
    }


# ---------------------------------------------------------------------------
# Planning a stock order
# ---------------------------------------------------------------------------

MAX_STOCK_ITEMS = 60
MAX_STOCK_DAYS = 3650


def _stock_days(raw: Any, name: str) -> Fraction:
    days = _money(raw, name)
    if days > MAX_STOCK_DAYS:
        raise BuiltinToolError(f"'{name}' must be at most {MAX_STOCK_DAYS} days")
    return days


def stock_plan(args: dict[str, Any], now: Callable[[], datetime] = _utc_now) -> dict[str, Any]:
    """When to reorder each item, and how much, so it lasts `coverDays` after the delivery arrives."""
    _only(args, {"items", "deliveryDays", "coverDays", "utcOffset"})
    items = args.get("items")
    if not isinstance(items, list) or not 1 <= len(items) <= MAX_STOCK_ITEMS:
        raise BuiltinToolError(f"'items' must list 1 to {MAX_STOCK_ITEMS} items")
    cover = _stock_days(args.get("coverDays", 14), "coverDays")
    today = now().astimezone(_parse_offset(args.get("utcOffset"))).date()

    plan = []
    for item in items:
        if not isinstance(item, dict) or not isinstance(item.get("name"), str) or not item["name"].strip():
            raise BuiltinToolError("Each item needs 'name', 'stock' and 'soldPerDay'")
        _only(item, {"name", "unit", "stock", "soldPerDay", "deliveryDays"})
        stock, sold = _money(item.get("stock"), "stock"), _money(item.get("soldPerDay"), "soldPerDay")
        raw_delivery = item.get("deliveryDays", args.get("deliveryDays"))
        if raw_delivery is None:
            raise BuiltinToolError("'deliveryDays' is needed: how many days the supplier takes")
        delivery = _stock_days(raw_delivery, "deliveryDays")
        row: dict[str, Any] = {"name": item["name"].strip(), "unit": item.get("unit") or ""}
        if sold == 0:
            plan.append((math.inf, {**row, "daysLeft": None, "orderQuantity": 0, "orderBy": None, "note": "Not selling, so no order is needed"}))
            continue
        left = stock / sold
        # Rounded down, so the delivery is never planned for after the shelf is empty.
        spare = math.floor(left - delivery)
        days_until_order = max(spare, 0)
        at_arrival = max(Fraction(0), stock - sold * (days_until_order + delivery))
        row |= {
            "daysLeft": round(float(left), 1),
            "orderQuantity": math.ceil(sold * cover - at_arrival),
            "orderBy": (today + timedelta(days=min(days_until_order, MAX_STOCK_DAYS))).isoformat(),
        }
        if spare < 0:
            row["note"] = "Runs out before a delivery can arrive, so order today"
        plan.append((left - delivery, row))
    plan.sort(key=lambda entry: entry[0])
    return {"today": today.isoformat(), "coverDays": float(cover), "items": [row for _, row in plan]}


# ---------------------------------------------------------------------------
# Invoice check
# ---------------------------------------------------------------------------

MAX_INVOICE_LINES = 100
_GSTIN = re.compile(r"[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]")


def _paise(amount: Fraction) -> Fraction:
    """Rounds to 0.01, halves up, as invoices do."""
    return Fraction(math.floor(amount * 100 + Fraction(1, 2)), 100)


def _compare(correct: Fraction, stated: Any, name: str) -> dict[str, Any]:
    if stated is None:
        return {"stated": None, "correct": float(correct), "ok": None}
    said = _money(stated, name)
    return {"stated": float(said), "correct": float(correct), "ok": said == correct}


def _tax_rate(raw: Any) -> Fraction:
    rate = _money(raw, "taxRate")
    if rate > 100:
        raise BuiltinToolError("'taxRate' is a percentage, at most 100")
    return rate


def invoice_check(args: dict[str, Any]) -> dict[str, Any]:
    """Recalculates an invoice: every line, the subtotal, the GST split and the grand total."""
    _only(args, {"lines", "taxRate", "supplierState", "buyerState", "statedSubtotal", "statedTax", "statedTotal", "gstin"})
    lines = args.get("lines")
    if not isinstance(lines, list) or not 1 <= len(lines) <= MAX_INVOICE_LINES:
        raise BuiltinToolError(f"'lines' must list 1 to {MAX_INVOICE_LINES} invoice lines")
    states = [args.get("supplierState"), args.get("buyerState")]
    for state in states:
        if state is not None and not isinstance(state, str):
            raise BuiltinToolError("'supplierState' and 'buyerState' must be text")
    known = [s.strip().casefold() for s in states if s and s.strip()]
    same_state = known[0] == known[1] if len(known) == 2 else None

    rows = []
    subtotal = Fraction(0)
    taxable: dict[Fraction, Fraction] = {}
    for line in lines:
        if not isinstance(line, dict) or not isinstance(line.get("name"), str) or not line["name"].strip():
            raise BuiltinToolError("Each line needs 'name', 'quantity' and 'rate'")
        _only(line, {"name", "quantity", "rate", "stated", "taxRate"})
        quantity, price = _money(line.get("quantity"), "quantity"), _money(line.get("rate"), "rate")
        amount = _paise(quantity * price)
        subtotal += amount
        rate = _tax_rate(line.get("taxRate", args.get("taxRate", 0)))
        taxable[rate] = taxable.get(rate, Fraction(0)) + amount
        rows.append({
            "name": line["name"].strip(), "quantity": float(quantity), "rate": float(price),
            # -1 is how the model says that no line total is written.
            **_compare(amount, None if line.get("stated") == -1 else line.get("stated"), "stated"),
        })

    result: dict[str, Any] = {"lines": rows, "subtotal": _compare(subtotal, args.get("statedSubtotal"), "statedSubtotal")}
    if same_state:
        half = sum((_paise(amount * rate / 200) for rate, amount in taxable.items()), Fraction(0))
        tax = half * 2
        split = {"cgst": float(half), "sgst": float(half)}
    else:
        tax = sum((_paise(amount * rate / 100) for rate, amount in taxable.items()), Fraction(0))
        split = {"igst": float(tax)} if same_state is False else {"note": "Both states are needed to split the tax"}
    result["tax"] = {**_compare(tax, args.get("statedTax"), "statedTax"), **split}
    result["grandTotal"] = _compare(subtotal + tax, args.get("statedTotal"), "statedTotal")
    if args.get("gstin") is not None:
        if not isinstance(args["gstin"], str):
            raise BuiltinToolError("'gstin' must be text")
        result["gstinFormatOk"] = bool(_GSTIN.fullmatch(args["gstin"].strip().upper()))
    checks = [*rows, result["subtotal"], result["tax"], result["grandTotal"]]
    result["everythingCorrect"] = all(c["ok"] is not False for c in checks)
    return result


# ---------------------------------------------------------------------------
# HTML to readable text (used by the web page reader)
# ---------------------------------------------------------------------------

_SKIPPED = {"script", "style", "noscript", "svg", "template", "iframe", "head", "nav", "footer", "form"}
_BLOCKS = {"p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "section", "article", "blockquote", "pre"}


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.title_parts: list[str] = []
        self._skip_depth = 0
        self._in_title = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "title":
            self._in_title = True
        elif tag in _SKIPPED:
            self._skip_depth += 1
        elif tag in _BLOCKS and not self._skip_depth:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False
        elif tag in _SKIPPED and self._skip_depth:
            self._skip_depth -= 1
        elif tag in _BLOCKS and not self._skip_depth:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title_parts.append(data)
        elif not self._skip_depth:
            self.parts.append(data)


def html_to_text(html: str) -> tuple[str, str]:
    """Returns (title, readable text). Scripts, styles and page chrome are dropped."""
    parser = _TextExtractor()
    try:
        parser.feed(html)
        parser.close()
    except Exception:  # malformed markup: keep whatever was read so far
        pass
    lines = [re.sub(r"[ \t\r\f\v]+", " ", line).strip() for line in "".join(parser.parts).split("\n")]
    text = "\n".join(line for line in lines if line)
    title = re.sub(r"\s+", " ", "".join(parser.title_parts)).strip()
    return title[:300], text
