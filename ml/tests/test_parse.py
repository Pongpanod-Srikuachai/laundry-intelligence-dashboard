import pytest

from ml.parse import (
    parse_age_years, parse_brand, parse_capacity_kg, parse_condition,
    parse_kind, parse_post_type, parse_price, says_ask_for_price,
)


@pytest.mark.parametrize("text,expected", [
    ("ขายเครื่องซัก LG 10kg ราคา 18,500 บาท", 18500),
    ("ปล่อย 1.2หมื่น ใช้มา 2 ปี", 12000),
    ("ขาย 10kg สภาพดี 15000 บาท", 15000),          # kg must not be read as price
    ("ราคา ๑๘๕๐๐ บาท", 18500),                      # Thai digits
    ("Samsung 15 กก. ฿22,000", 22000),
    ("เหลือ 9500.- ส่งฟรี", 9500),
    ("ขายด่วน 2 แสน รวมเครื่อง 6 ตัว", 200000),
    ("ราคา 18k", 18000),
    ("ขายเครื่องซัก 10kg สนใจทักแชท", None),
])
def test_parse_price(text, expected):
    assert parse_price(text) == expected


def test_ask_for_price():
    assert says_ask_for_price("สนใจทักแชทค่ะ")
    assert not says_ask_for_price("ราคา 18500")


@pytest.mark.parametrize("text,expected", [
    ("LG 10kg", 10), ("ขนาด 15 กก.", 15), ("ซัก 9.5 กิโล", 9.5), ("ไม่ระบุ", None),
])
def test_capacity(text, expected):
    assert parse_capacity_kg(text) == expected


@pytest.mark.parametrize("text,year,expected", [
    ("ใช้มา 3 ปี", None, 3), ("ใช้ไป 6 เดือน", None, 0.5),
    ("ซื้อปี 2565", 2025, 3), ("ซื้อมาปี 2023", 2025, 2), ("มือ1 ยังไม่แกะ", None, 0),
    ("สภาพดี", None, None),
])
def test_age(text, year, expected):
    assert parse_age_years(text, year) == expected


def test_brand_aliases():
    assert parse_brand("ขาย แอลจี ฝาหน้า") == "LG"
    assert parse_brand("ซัมซุง 15kg") == "Samsung"
    assert parse_brand("speed queen หยอดเหรียญ") == "Speed Queen"
    assert parse_brand("เครื่องซักผ้า") is None


def test_condition_repair_wins_over_good():
    assert parse_condition("สภาพสวย แต่ไม่ปั่น ต้องซ่อม") == "repair"
    assert parse_condition("สภาพ 95% ใช้งานปกติ") == "good"
    assert parse_condition("มีรอยนิดหน่อย") == "fair"


def test_kind():
    assert parse_kind("ขายเครื่องอบผ้า 15kg") == "dryer"
    assert parse_kind("ขายเครื่องซักผ้า") == "washer"


@pytest.mark.parametrize("text,expected", [
    ("เซ้งร้านสะดวกซัก 8 เครื่อง", "shop_takeover"),
    ("รับซ่อมเครื่องซักผ้าหยอดเหรียญ", "service_ad"),
    ("ขายบอร์ด LG 10kg ราคา 1500 บาท", "parts"),
    ("LG กับ Samsung ยี่ห้อไหนดีกว่ากัน?", "question"),
    ("ขายเครื่องซัก LG 10kg ราคา 18500", "machine"),
])
def test_post_type(text, expected):
    assert parse_post_type(text) == expected
