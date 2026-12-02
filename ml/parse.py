"""Extract structured fields from the free text of a Facebook post (Thai).

Every function takes raw post text and returns a value or None.
None always means "the post did not say" — never a guess.
"""
from __future__ import annotations

import re

THAI_DIGITS = str.maketrans("๐๑๒๓๔๕๖๗๘๙", "0123456789")

BRANDS = {
    "LG": ["lg", "แอลจี"],
    "Samsung": ["samsung", "ซัมซุง", "ซำซุง"],
    "Electrolux": ["electrolux", "อีเลคโทรลักซ์", "อีเล็คโทรลักซ์", "อีเลคโทรลักซ"],
    "Speed Queen": ["speed queen", "speedqueen", "สปีดควีน"],
    "Haier": ["haier", "ไฮเออร์"],
    "Toshiba": ["toshiba", "โตชิบา"],
    "Hitachi": ["hitachi", "ฮิตาชิ"],
    "Primus": ["primus", "พรีมัส"],
}

NO_PRICE_WORDS = ["ทักแชท", "สอบถามราคา", "ราคาทัก", "inbox", "ib ", "ทักมา", "ราคาคุยกัน"]


def normalize(text: str) -> str:
    text = (text or "").translate(THAI_DIGITS).lower()
    text = re.sub(r"(?<=\d),(?=\d{3})", "", text)  # 18,500 -> 18500
    return re.sub(r"\s+", " ", text).strip()


_NUM = r"(?<![\d.])(\d+(?:\.\d+)?)"
_UNIT = r"\s*(หมื่น|แสน|พัน|k(?!g))?(?!\d|\.\d)"


def _to_baht(num: str, unit: str | None) -> float:
    value = float(num)
    return value * {"หมื่น": 10_000, "แสน": 100_000, "พัน": 1_000, "k": 1_000}.get(unit or "", 1)


def parse_price(text: str) -> float | None:
    t = normalize(text)
    patterns = [
        rf"(?:ราคา|ขาย|ปล่อย|เหลือ|ลดเหลือ)\s*:?\s*(?:฿\s*)?{_NUM}{_UNIT}(?!\s*(?:kg|กก|กิโล|ปี|เดือน|เครื่อง))",
        rf"฿\s*{_NUM}{_UNIT}",
        rf"{_NUM}{_UNIT}\s*(?:บาท|บ\.|\.-)",
        rf"{_NUM}\s*(หมื่น|แสน)",
    ]
    for p in patterns:
        m = re.search(p, t)
        if m:
            return _to_baht(m.group(1), m.group(2))
    return None


def says_ask_for_price(text: str) -> bool:
    t = normalize(text)
    return any(w in t for w in NO_PRICE_WORDS)


def parse_capacity_kg(text: str) -> float | None:
    m = re.search(rf"{_NUM}\s*(?:kg|กก\.?|กิโล)", normalize(text))
    return float(m.group(1)) if m else None


def parse_age_years(text: str, post_year: int | None = None) -> float | None:
    t = normalize(text)
    m = re.search(rf"(?:ใช้มา|ใช้ไป|ใช้งาน|อายุ|ใช้)\s*(?:ได้)?\s*{_NUM}\s*(ปี|เดือน)", t)
    if m:
        value = float(m.group(1))
        return round(value / 12, 2) if m.group(2) == "เดือน" else value
    m = re.search(r"ซื้อ(?:มา)?(?:เมื่อ)?\s*(?:ปี|พ\.ศ\.)?\s*(25\d\d|20\d\d)", t)
    if m and post_year:
        year = int(m.group(1))
        year = year - 543 if year > 2400 else year
        return float(max(post_year - year, 0))
    if re.search(r"มือ\s*1|ยังไม่แกะ|ของใหม่", t):
        return 0.0
    return None


def parse_brand(text: str) -> str | None:
    t = normalize(text)
    for brand, aliases in BRANDS.items():
        if any(a in t for a in aliases):
            return brand
    return None


def parse_condition(text: str) -> str | None:
    t = normalize(text)
    if re.search(r"ต้องซ่อม|เสีย|ไม่ปั่น|ไม่ติด|ขายซาก|ซ่อมต่อ", t):
        return "repair"
    if re.search(r"มีรอย|พอใช้|สภาพกลาง|ตามสภาพ", t):
        return "fair"
    if re.search(r"สภาพดี|สวย|เหมือนใหม่|9\d\s*%|ใช้งานปกติ|ไม่เคยซ่อม|มือ\s*1", t):
        return "good"
    return None


def parse_kind(text: str) -> str:
    t = normalize(text)
    if "อบ" in t and "ซัก" not in t:
        return "dryer"
    return "washer"


def parse_coin_op(text: str) -> bool:
    return bool(re.search(r"หยอดเหรียญ|เหรียญ|coin|ตู้", normalize(text)))


def parse_post_type(text: str) -> str:
    """machine | shop_takeover | parts | service_ad | question"""
    t = normalize(text)
    if "เซ้ง" in t:
        return "shop_takeover"
    if re.search(r"รับซ่อม|บริการซ่อม|รับล้าง|ช่างซ่อม", t):
        return "service_ad"
    if re.search(r"อะไหล่|บอร์ด|มอเตอร์|สายพาน", t) and not re.search(r"เครื่องซัก|เครื่องอบ", t):
        return "parts"
    selling = re.search(r"ขาย|ปล่อย|ราคา|฿|บาท", t)
    if not selling or re.search(r"ใครรู้|ควรซื้อ|แนะนำหน่อย|ดีไหม|ดีมั้ย|\?$", t):
        return "question"
    return "machine"
