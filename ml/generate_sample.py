"""Generate SYNTHETIC posts so the pipeline runs before real data exists.

The output has exactly the columns a person fills in when copying posts from
the Facebook group (see data/template/posts_template.csv). Replace
data/raw/posts.csv with real collected posts and re-run the pipeline.

    python -m ml.generate_sample
"""
from __future__ import annotations

import csv
import random
from datetime import date, timedelta
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "data" / "raw" / "posts.csv"
rng = random.Random(42)

BRANDS = {  # name shown in post -> (canonical, price multiplier)
    "LG": 1.0, "แอลจี": 1.0, "Samsung": 0.95, "ซัมซุง": 0.95, "Electrolux": 1.05,
    "Speed Queen": 1.45, "สปีดควีน": 1.45, "Haier": 0.75, "Toshiba": 0.8, "Primus": 1.6,
}
PROVINCES = ["ขอนแก่น", "กรุงเทพฯ", "เชียงใหม่", "นนทบุรี", "ชลบุรี", "อุดรธานี", "นครราชสีมา", "ปทุมธานี"]
CONDITIONS = {"good": (["สภาพดี", "สภาพสวย 95%", "ใช้งานปกติ ไม่เคยซ่อม", "เหมือนใหม่"], 1.0),
              "fair": (["มีรอยนิดหน่อย", "สภาพพอใช้", "ขายตามสภาพ"], 0.82),
              "repair": (["ไม่ปั่น ต้องซ่อม", "บอร์ดเสีย ขายซาก", "ต้องซ่อมต่อ"], 0.45),
              None: ([""], 0.9)}


def fair_price(brand_mult, kind, kg, age, cond_mult, coin):
    new_price = (14_000 + 1_900 * kg) * brand_mult * (1.12 if kind == "dryer" else 1.0) * (1.25 if coin else 1.0)
    return new_price * (0.86 ** age) * cond_mult


def fmt_price(p: int) -> str:
    style = rng.random()
    if style < 0.35:
        return f"ราคา {p:,} บาท"
    if style < 0.55:
        return f"{p} บาท"
    if style < 0.7 and p % 1000 == 0 and p >= 10_000:
        return f"ปล่อย {p / 10_000:g}หมื่น"
    if style < 0.8:
        return f"฿{p:,}"
    if style < 0.88:
        return f"เหลือ {p}.-"
    return f"ราคา {str(p).translate(str.maketrans('0123456789', '๐๑๒๓๔๕๖๗๘๙'))} บาท"


def machine_post(d: date):
    brand = rng.choice(list(BRANDS))
    kind = "dryer" if rng.random() < 0.3 else "washer"
    kg = rng.choice([8, 9, 10, 10, 10, 12, 13, 15, 15, 18, 20] if kind == "washer" else [10, 15, 15, 20, 25])
    age = rng.choice([0.5, 1, 1, 2, 2, 3, 3, 4, 5, 6, 8])
    cond = rng.choices(["good", "fair", "repair", None], [0.55, 0.2, 0.1, 0.15])[0]
    coin = rng.random() < 0.7
    price = fair_price(BRANDS[brand], kind, kg, age, CONDITIONS[cond][1], coin) * rng.lognormvariate(0, 0.13)
    price = int(round(price, -2 if price < 10_000 else -3 if rng.random() < 0.4 else -2))

    what = "เครื่องอบผ้า" if kind == "dryer" else "เครื่องซักผ้า"
    coin_txt = "หยอดเหรียญ " if coin else ""
    age_txt = rng.choice([f"ใช้มา {age:g} ปี", f"ใช้ไป {int(age * 12)} เดือน" if age < 1 else f"อายุ {age:g} ปี",
                          f"ซื้อปี {d.year + 543 - int(age)}", ""]) if rng.random() < 0.85 else ""
    kg_txt = rng.choice([f"{kg}kg", f"{kg} กก.", f"{kg} กิโล"]) if rng.random() < 0.92 else ""
    price_txt = fmt_price(price) if rng.random() < 0.86 else "สนใจทักแชทค่ะ"
    tail = rng.choice(["", "รับเองหน้าร้าน", "ส่งได้ทั่วประเทศ", "ขายเพราะปิดร้าน", "อัพเกรดเครื่องใหม่"])
    text = " ".join(x for x in [rng.choice(["ขาย", "ขายด่วน", "ปล่อย"]) + what, coin_txt + brand, kg_txt,
                                age_txt, rng.choice(CONDITIONS[cond][0]), price_txt, tail] if x)

    fair = fair_price(BRANDS[brand], kind, kg, age, CONDITIONS[cond][1], coin)
    p_sold = 0.75 if price < fair * 0.92 else 0.5 if price < fair * 1.08 else 0.22
    return text, "Y" if rng.random() < p_sold else "N"


JUNK = [
    "LG กับ Samsung ยี่ห้อไหนทนกว่ากันครับ?",
    "เปิดร้านสะดวกซักหน้าหอ ควรซื้อกี่เครื่องดีคะ แนะนำหน่อย",
    "รับซ่อมเครื่องซักผ้าหยอดเหรียญทุกยี่ห้อ ช่างมีประสบการณ์ โทรเลย",
    "รับล้างเครื่องซักผ้า ฝาหน้า ฝาบน นอกสถานที่",
    "ขายบอร์ด LG 10kg ราคา 1,500 บาท",
    "ขายมอเตอร์เครื่องอบ ราคา 2,800 บาท",
    "เซ้งร้านสะดวกซัก 8 เครื่อง หน้ามหาลัย ยอดขาย 45,000/เดือน ราคา 6 แสน",
    "เซ้งด่วน ร้านสะดวกซักในปั๊ม เครื่อง LG 6 ตัว ราคา 4.5 แสน",
    "ขายเครื่องซักผ้าหยอดเหรียญ LG 10kg ราคา 1 บาท ทักมาคุยราคาจริง",
    "ใครรู้บ้างคะ ค่าไฟร้านสะดวกซักเดือนละเท่าไหร่",
]


def main():
    start = date(2024, 1, 1)
    rows, last_machine = [], None
    for i in range(520):
        d = start + timedelta(days=int(i * 1065 / 520) + rng.randint(0, 3))
        r = rng.random()
        if r < 0.2:
            text, sold = rng.choice(JUNK), ""
        elif r < 0.26 and last_machine:  # repost of an earlier listing
            text, sold = last_machine
        else:
            text, sold = machine_post(d)
            last_machine = (text, sold)
        rows.append({"post_id": f"SYN-{i + 1:04d}", "post_date": d.isoformat(),
                     "province": rng.choice(PROVINCES), "text": text, "marked_sold": sold})

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} synthetic posts -> {OUT}")


if __name__ == "__main__":
    main()
