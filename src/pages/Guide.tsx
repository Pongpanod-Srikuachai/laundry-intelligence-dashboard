import {
  ArrowRight, BookOpen, Calculator, ChartColumn, CircleHelp, Database, Info, LayoutDashboard, LogIn, Target,
  TriangleAlert, UserCog,
} from 'lucide-react'
import { ReactNode, useEffect, useState } from 'react'

type Section = { id: string; title: string; icon: ReactNode; body: ReactNode }

const Steps = ({ items }: { items: ReactNode[] }) => (
  <ol className="steps">{items.map((s, i) => <li key={i}><span>{i + 1}</span><div>{s}</div></li>)}</ol>
)
const Tip = ({ children }: { children: ReactNode }) => <div className="callout tip"><Info size={17} /><div>{children}</div></div>
const Warn = ({ children }: { children: ReactNode }) => <div className="callout warn"><TriangleAlert size={17} /><div>{children}</div></div>
const Go = ({ to, children }: { to: string; children: ReactNode }) => <a className="go" href={'#' + to}>{children}<ArrowRight size={14} /></a>

const SECTIONS: Section[] = [
  {
    id: 'start', title: 'เริ่มต้นใช้งาน', icon: <LogIn size={18} />,
    body: <>
      <p>LaundryIQ ช่วยตอบคำถามเดียว: <b>เครื่องซักหยอดเหรียญมือสองเครื่องนี้ ควรซื้อหรือขายที่ราคาเท่าไร</b> โดยดูจากประกาศขายจริงในกลุ่ม Facebook</p>
      <Steps items={[
        <>เข้าสู่ระบบด้วยชื่อผู้ใช้และรหัสผ่านที่ผู้ดูแลให้มา (ระบบจำการเข้าสู่ระบบไว้ 7 วัน)</>,
        <>ใช้เมนูด้านซ้ายเพื่อสลับหน้า — บนมือถือกดปุ่ม ☰ มุมซ้ายบน</>,
        <>ปุ่มพระอาทิตย์/พระจันทร์ มุมขวาบน สลับโหมดสว่าง–มืด</>,
        <>ปุ่ม “พิมพ์รายงาน” พิมพ์หรือบันทึกหน้าปัจจุบันเป็น PDF</>,
      ]} />
      <Warn>ถ้าเห็นแถบสีส้ม “ข้อมูลสังเคราะห์” แปลว่ายังใช้ข้อมูลทดสอบ ตัวเลขยังใช้ตัดสินใจจริงไม่ได้</Warn>
    </>,
  },
  {
    id: 'overview', title: 'อ่านหน้าภาพรวม', icon: <LayoutDashboard size={18} />,
    body: <>
      <p>หน้านี้เรียงจาก <b>คำตอบ → ตัวชี้วัด → เหตุผล → หลักฐาน</b> อ่านจากบนลงล่างได้เลย</p>
      <dl className="defs">
        <div><dt>กล่องสรุปด้านบน</dt><dd>ราคากลางของตลาด และข้อค้นพบสำคัญ 4 ข้อ ตัวเลขทั้งหมดคำนวณจากข้อมูลอัตโนมัติ</dd></div>
        <div><dt>การ์ดตัวเลข 4 ใบ</dt><dd>เทียบไตรมาสล่าสุดที่จบแล้ว กับไตรมาสก่อนหน้า ป้ายเขียว ↗ = เพิ่มขึ้น เส้นเล็กๆ คือแนวโน้มย้อนหลัง</dd></div>
        <div><dt>หัวข้อกราฟ</dt><dd>หัวข้อคือข้อสรุปของกราฟนั้น เช่น “ยิ่งเก่า ยิ่งถูก — เฉลี่ยลดปีละ 13%” ชี้เมาส์บนกราฟเพื่อดูตัวเลขแต่ละจุด</dd></div>
        <div><dt>ตารางประกาศล่าสุด</dt><dd>คอลัมน์ “ต่าง” สีเขียว = ตั้งราคาถูกกว่าราคาประเมินเกิน 10%, สีส้ม = แพงกว่าเกิน 10%</dd></div>
      </dl>
      <Tip>คำที่มีเส้นประใต้ ชี้เมาส์ (หรือแตะ) เพื่อดูคำอธิบาย</Tip>
      <Go to="overview">ไปหน้าภาพรวม</Go>
    </>,
  },
  {
    id: 'estimate', title: 'ประเมินราคาเครื่อง', icon: <Calculator size={18} />,
    body: <>
      <Steps items={[
        <>เลือก <b>ยี่ห้อ</b> และ <b>ประเภท</b> (เครื่องซัก หรือ เครื่องอบ)</>,
        <>กรอก <b>ขนาด (kg)</b> และ <b>อายุ (ปี)</b> — ถ้าไม่รู้อายุ ติ๊ก “ไม่ทราบอายุเครื่อง”</>,
        <>เลือก <b>สภาพ</b> และระบุว่าเป็นเครื่องหยอดเหรียญหรือไม่ แล้วกด “ประเมินราคา”</>,
        <>อ่านผล: ตัวเลขใหญ่คือราคาที่ประเมิน และ <b>ช่วงที่น่าจะเป็น</b> คือช่วงที่ราคาจริงตกอยู่ 8 ใน 10 ครั้ง</>,
        <>เลื่อนดู <b>ประกาศจริงที่ใกล้เคียง</b> เพื่อเทียบกับตัวเลขที่ระบบประเมิน</>,
      ]} />
      <Tip>ถ้าจะขายให้ออกเร็ว: ข้อมูลชี้ว่าประกาศที่ตั้งราคาต่ำกว่าราคาประเมินเกิน 10% ขายออกบ่อยกว่าที่ตั้งแพงชัดเจน</Tip>
      <Go to="estimate">ไปหน้าประเมินราคา</Go>
    </>,
  },
  {
    id: 'market', title: 'วิเคราะห์ตลาด', icon: <ChartColumn size={18} />,
    body: <>
      <p>ดูราคามัธยฐานแยกตามยี่ห้อ ขนาด อายุ และสภาพ พร้อมสัดส่วนที่ขายออกของแต่ละกลุ่ม ใช้ตอบคำถามเช่น “LG 10 kg ปกติขายกันเท่าไร” หรือ “เครื่องต้องซ่อมราคาตกแค่ไหน”</p>
      <Tip>กลุ่มที่มีประกาศน้อย (ดูคอลัมน์ “โพสต์”) ตัวเลขจะเหวี่ยงได้มาก อย่าสรุปจากกลุ่มที่มีไม่ถึง 10 ประกาศ</Tip>
      <Go to="market">ไปหน้าวิเคราะห์ตลาด</Go>
    </>,
  },
  {
    id: 'accuracy', title: 'เช็กว่าเชื่อตัวเลขได้แค่ไหน', icon: <Target size={18} />,
    body: <>
      <p>ระบบทดสอบโดย <b>ให้โมเดลเรียนจากประกาศเก่า แล้วให้ทายราคาประกาศใหม่ที่ไม่เคยเห็น</b> จากนั้นเทียบกับราคาจริง</p>
      <dl className="defs">
        <div><dt>กล่องสีเขียวด้านบน</dt><dd>โมเดลแม่นกว่า “วิธีพื้นฐาน” (ใช้แค่ราคากลาง) หรือไม่ — ถ้าไม่ ระบบจะใช้วิธีพื้นฐานแทนเองอัตโนมัติ</dd></div>
        <div><dt>ตารางเปรียบเทียบ</dt><dd>คอลัมน์โมเดลที่เป็นสีเขียว คือชนะวิธีพื้นฐานในตัวชี้วัดนั้น</dd></div>
        <div><dt>กราฟจุด</dt><dd>จุดยิ่งใกล้เส้นทแยง ยิ่งทายแม่น จุดที่อยู่ไกลเส้นคือกรณีที่ทายพลาด</dd></div>
        <div><dt>โพสต์ที่ทายผิดมากที่สุด</dt><dd>อ่านข้อความเพื่อหาสาเหตุ — มักเป็นประกาศที่ไม่บอกอายุหรือสภาพ</dd></div>
      </dl>
      <Go to="evaluation">ไปหน้าความแม่นยำ</Go>
    </>,
  },
  {
    id: 'quality', title: 'คุณภาพข้อมูล', icon: <Database size={18} />,
    body: <>
      <p>แสดงว่าเก็บโพสต์มากี่โพสต์ ใช้ได้กี่โพสต์ และ<b>ตัดทิ้งเพราะอะไร</b> เช่น โพสต์ถามทั่วไป ไม่ระบุราคา หรือโพสต์ซ้ำ ทุกโพสต์ที่ตัดทิ้งมีเหตุผลกำกับ</p>
      <p>ส่วน “ช่องข้อมูลที่หายบ่อย” บอกว่าควรให้คนเก็บข้อมูลถามเพิ่มเรื่องอะไร เช่น อายุเครื่อง</p>
      <Go to="data">ไปหน้าคุณภาพข้อมูล</Go>
    </>,
  },
  {
    id: 'admin', title: 'สำหรับผู้ดูแลระบบ', icon: <UserCog size={18} />,
    body: <>
      <h3>อัปเดตข้อมูลจากกลุ่ม Facebook</h3>
      <Steps items={[
        <>ขออนุญาตแอดมินกลุ่มก่อนเก็บข้อมูล และ<b>ห้ามเก็บชื่อหรือเบอร์โทร</b>ของผู้โพสต์</>,
        <>คัดลอกโพสต์ลง Google Sheet ตามแม่แบบ <code>data/template/posts_template.csv</code></>,
        <>Export เป็น CSV แล้วบันทึกทับ <code>data/raw/posts.csv</code></>,
        <>รัน <code>npm run pipeline</code> แล้วรีเฟรชหน้าเว็บ</>,
      ]} />
      <table className="table guide-table">
        <thead><tr><th>คอลัมน์</th><th>ใส่อะไร</th><th>ตัวอย่าง</th></tr></thead>
        <tbody>
          <tr><td><code>post_id</code></td><td>รหัสไม่ซ้ำ</td><td>FB-0001</td></tr>
          <tr><td><code>post_date</code></td><td>วันที่โพสต์ (ปี ค.ศ.)</td><td>2026-11-03</td></tr>
          <tr><td><code>province</code></td><td>จังหวัด</td><td>ขอนแก่น</td></tr>
          <tr><td><code>text</code></td><td>ข้อความโพสต์ทั้งหมด</td><td>ขายเครื่องซัก LG 10kg ใช้มา 2 ปี…</td></tr>
          <tr><td><code>marked_sold</code></td><td>Y ถ้าผู้ขายแจ้งว่าขายแล้ว ไม่งั้น N</td><td>Y</td></tr>
        </tbody>
      </table>
      <h3>จัดการผู้ใช้</h3>
      <dl className="defs">
        <div><dt>เพิ่ม / รีเซ็ตรหัส</dt><dd><code>python -m ml.auth add ชื่อผู้ใช้ --name "ชื่อที่แสดง"</code></dd></div>
        <div><dt>ดูรายชื่อ</dt><dd><code>python -m ml.auth list</code></dd></div>
        <div><dt>ลบผู้ใช้</dt><dd><code>python -m ml.auth remove ชื่อผู้ใช้</code></dd></div>
      </dl>
      <Tip>ใส่รหัสผิด 5 ครั้งภายใน 5 นาที ระบบจะล็อกการเข้าสู่ระบบจากเครื่องนั้นไว้ 5 นาที</Tip>
    </>,
  },
  {
    id: 'terms', title: 'คำศัพท์', icon: <BookOpen size={18} />,
    body: (
      <dl className="defs defs-terms">
        <div><dt>ราคามัธยฐาน</dt><dd>ราคาตรงกลางเมื่อเรียงจากถูกไปแพง ไม่โดนราคาที่สูง/ต่ำผิดปกติดึง</dd></div>
        <div><dt>ราคาต่อ kg</dt><dd>ราคาหารด้วยขนาดเครื่อง ใช้เทียบเครื่องเล็กกับเครื่องใหญ่ได้ยุติธรรม</dd></div>
        <div><dt>ราคาประเมิน</dt><dd>ราคาที่โมเดลคำนวณจากสเปกเครื่อง</dd></div>
        <div><dt>ช่วงที่น่าจะเป็น</dt><dd>ช่วงราคาที่ราคาจริงตกอยู่ 8 ใน 10 ครั้ง จากการทดสอบ</dd></div>
        <div><dt>วิธีพื้นฐาน (baseline)</dt><dd>ทายด้วยราคากลางของเครื่องประเภทและขนาดเดียวกัน ใช้เป็นเกณฑ์ว่าโมเดลต้องเก่งกว่านี้</dd></div>
        <div><dt>MAE</dt><dd>ทายคลาดเฉลี่ยกี่บาท ยิ่งต่ำยิ่งดี</dd></div>
        <div><dt>MAPE</dt><dd>ทายคลาดเฉลี่ยกี่เปอร์เซ็นต์ ยิ่งต่ำยิ่งดี</dd></div>
        <div><dt>ขายออก</dt><dd>ผู้ขายแก้โพสต์หรือคอมเมนต์ว่าขายแล้ว (ไม่รู้ราคาที่ตกลงจริง)</dd></div>
      </dl>
    ),
  },
  {
    id: 'faq', title: 'คำถามที่พบบ่อย', icon: <CircleHelp size={18} />,
    body: (
      <div className="faq">
        <details><summary>ราคาที่ได้ คือราคาที่ซื้อขายกันจริงไหม?</summary>
          <p>ไม่ใช่ — เป็นราคา<b>ที่ตั้งขาย</b>ในประกาศ ราคาที่ตกลงกันจริงมักต่ำกว่านี้เล็กน้อย</p></details>
        <details><summary>ทำไมบางหน้าขึ้น “โหลดข้อมูลไม่ได้”?</summary>
          <p>เซิร์ฟเวอร์ไม่ได้รัน ให้เปิดใหม่ด้วย <code>npm run dev</code> หรือยังไม่เคยรัน <code>npm run pipeline</code></p></details>
        <details><summary>ถูกพากลับมาหน้าเข้าสู่ระบบเอง</summary>
          <p>การเข้าสู่ระบบหมดอายุ (7 วัน) หรือผู้ดูแลลบ/รีเซ็ตบัญชีของคุณ ให้เข้าสู่ระบบใหม่</p></details>
        <details><summary>ยี่ห้อของฉันไม่มีในรายการ</summary>
          <p>ยังไม่มีประกาศของยี่ห้อนั้นในข้อมูล ให้เลือกยี่ห้อใกล้เคียงในระดับราคาเดียวกัน แล้วดูช่วงราคาประกอบ</p></details>
      </div>
    ),
  },
]

export default function Guide() {
  const [active, setActive] = useState(SECTIONS[0].id)

  // Highlight the section currently on screen in the table of contents.
  useEffect(() => {
    const obs = new IntersectionObserver(entries => {
      const top = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (top) setActive(top.target.id.replace('guide-', ''))
    }, { rootMargin: '-80px 0px -60% 0px' })
    SECTIONS.forEach(s => { const el = document.getElementById('guide-' + s.id); if (el) obs.observe(el) })
    return () => obs.disconnect()
  }, [])

  // Hash is used for page routing, so the table of contents scrolls instead of linking.
  const jump = (id: string) => document.getElementById('guide-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="guide">
      <nav className="guide-toc" aria-label="สารบัญคู่มือ">
        <div className="guide-toc-title">สารบัญ</div>
        {SECTIONS.map((s, i) => (
          <button key={s.id} className={active === s.id ? 'on' : ''} onClick={() => jump(s.id)}>
            <span>{i + 1}</span>{s.title}
          </button>
        ))}
      </nav>
      <div className="guide-body">
        {SECTIONS.map((s, i) => (
          <section key={s.id} id={'guide-' + s.id} className="card guide-section">
            <header>
              <span className="guide-icon">{s.icon}</span>
              <div>
                <div className="guide-no">ส่วนที่ {i + 1}</div>
                <h2>{s.title}</h2>
              </div>
            </header>
            {s.body}
          </section>
        ))}
      </div>
    </div>
  )
}
