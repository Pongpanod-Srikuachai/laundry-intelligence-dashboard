import {
  BookOpen, Calculator, CalendarRange, ChartColumn, Database, LayoutDashboard, LogOut, Menu, Moon, Printer, Sun, Target,
  WashingMachine, X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { LOGOUT_EVENT, Quality, User, api, session, thDate } from './api'
import DataQuality from './pages/DataQuality'
import Estimate from './pages/Estimate'
import Evaluation from './pages/Evaluation'
import Guide from './pages/Guide'
import Login from './pages/Login'
import Market from './pages/Market'
import Overview from './pages/Overview'

const PAGES = [
  { id: 'overview', label: 'ภาพรวม', icon: LayoutDashboard, el: Overview,
    lead: 'สรุปตลาดเครื่องซักหยอดเหรียญมือสอง จากประกาศขายในกลุ่ม Facebook' },
  { id: 'estimate', label: 'ประเมินราคา', icon: Calculator, el: Estimate,
    lead: 'กรอกสเปกเครื่อง ดูราคาที่สมเหตุสมผล พร้อมประกาศจริงที่ใกล้เคียง' },
  { id: 'market', label: 'วิเคราะห์ตลาด', icon: ChartColumn, el: Market,
    lead: 'ราคาแยกตามยี่ห้อ ขนาด อายุ และสภาพเครื่อง' },
  { id: 'evaluation', label: 'ความแม่นยำโมเดล', icon: Target, el: Evaluation,
    lead: 'โมเดลทายราคาถูกแค่ไหน วัดกับโพสต์ที่โมเดลไม่เคยเห็น' },
  { id: 'data', label: 'คุณภาพข้อมูล', icon: Database, el: DataQuality,
    lead: 'โพสต์ที่เก็บมา ใช้ได้กี่โพสต์ และตัดอะไรทิ้งไปเพราะอะไร' },
  { id: 'guide', label: 'คู่มือการใช้งาน', icon: BookOpen, el: Guide,
    lead: 'วิธีใช้แต่ละหน้า วิธีอ่านตัวเลข และวิธีอัปเดตข้อมูล' },
] as const

type PageId = (typeof PAGES)[number]['id']
type Theme = 'light' | 'dark'
const fromHash = (): PageId => PAGES.find(p => '#' + p.id === location.hash)?.id ?? 'overview'

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* storage blocked */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  // undefined = still checking the saved session; null = logged out
  const [user, setUser] = useState<User | null | undefined>(session.get() ? undefined : null)
  const [notice, setNotice] = useState<string>()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch { /* storage blocked */ }
  }, [theme])

  useEffect(() => {
    if (session.get()) api.me().then(setUser).catch(() => setUser(null))
    const onLogout = () => { setUser(null); setNotice('การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบใหม่') }
    window.addEventListener(LOGOUT_EVENT, onLogout)
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout)
  }, [])

  if (user === undefined) return <div className="boot"><span className="spinner" /></div>
  if (user === null) return <Login onLogin={u => { setNotice(undefined); setUser(u) }} notice={notice} />

  const logout = () => { session.clear(); setNotice('ออกจากระบบแล้ว'); setUser(null) }
  return <Dashboard user={user} theme={theme} setTheme={setTheme} logout={logout} />
}

function Dashboard({ user, theme, setTheme, logout }:
  { user: User; theme: Theme; setTheme: (t: Theme) => void; logout: () => void }) {
  const [page, setPage] = useState<PageId>(fromHash)
  const [menuOpen, setMenuOpen] = useState(false)
  const [quality, setQuality] = useState<Quality | null>(null)

  useEffect(() => {
    const onHash = () => { setPage(fromHash()); setMenuOpen(false); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    api.quality().then(setQuality).catch(() => {})
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const current = PAGES.find(p => p.id === page)!
  const Page = current.el
  const initials = (user.name || user.username).trim().slice(0, 2)

  return (
    <div className="shell">
      {menuOpen && <button className="scrim" aria-label="ปิดเมนู" onClick={() => setMenuOpen(false)} />}

      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark"><WashingMachine size={19} /></span>
          <div>
            <div className="brand-name">Laundry<span>IQ</span></div>
            <div className="brand-sub">ราคาเครื่องซักมือสอง</div>
          </div>
          <button className="icon-btn sidebar-close" onClick={() => setMenuOpen(false)} aria-label="ปิดเมนู"><X size={18} /></button>
        </div>

        <nav className="nav" aria-label="เมนูหลัก">
          <div className="nav-label">วิเคราะห์</div>
          {PAGES.slice(0, 5).map(p => <NavLink key={p.id} p={p} on={p.id === page} />)}
          <div className="nav-label nav-label-gap">ช่วยเหลือ</div>
          {PAGES.slice(5).map(p => <NavLink key={p.id} p={p} on={p.id === page} />)}
        </nav>

        {quality && (
          <div className="source">
            <div className="source-title">แหล่งข้อมูล</div>
            <dl>
              <div><dt>โพสต์</dt><dd>{quality.total_posts.toLocaleString()}</dd></div>
              <div><dt>ใช้ได้</dt><dd>{quality.usable_posts.toLocaleString()}</dd></div>
              <div><dt>ล่าสุด</dt><dd>{thDate(quality.date_to)}</dd></div>
            </dl>
            {quality.is_sample && <span className="source-badge">ข้อมูลสังเคราะห์</span>}
          </div>
        )}

        <div className="profile">
          <span className="avatar" aria-hidden>{initials}</span>
          <div className="profile-text">
            <b>{user.name}</b>
            <small>{user.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้ใช้งาน'} · {user.username}</small>
          </div>
          <button className="icon-btn" onClick={logout} aria-label="ออกจากระบบ" title="ออกจากระบบ"><LogOut size={16} /></button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="เปิดเมนู"><Menu size={20} /></button>
          <div className="crumbs"><span>แดชบอร์ด</span><span className="sep">/</span><b>{current.label}</b></div>
          <div className="top-actions">
            {quality && (
              <span className="chip chip-period"><CalendarRange size={14} />{thDate(quality.date_from)} – {thDate(quality.date_to)}</span>
            )}
            <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'} title={theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="btn-ghost" onClick={() => window.print()}><Printer size={16} /><span>พิมพ์รายงาน</span></button>
          </div>
        </header>

        <main className="page">
          {quality?.is_sample && page !== 'guide' && (
            <div className="banner">
              <b>ข้อมูลสังเคราะห์สำหรับทดสอบระบบ</b> — ตัวเลขยังไม่ใช่ราคาตลาดจริง
              แทนที่ <code>data/raw/posts.csv</code> ด้วยโพสต์ที่เก็บจากกลุ่ม แล้วรัน <code>npm run pipeline</code>
            </div>
          )}
          <div className="page-head">
            <h1>{current.label}</h1>
            <p>{current.lead}</p>
          </div>
          <Page key={page} />
        </main>

        <footer className="foot">
          <span>LaundryIQ · ข้อมูลจากประกาศในกลุ่ม Facebook ตัดชื่อและเบอร์โทรออกแล้ว</span>
          <span>ราคาในประกาศคือราคาตั้งขาย ไม่ใช่ราคาซื้อขายจริง</span>
        </footer>
      </div>
    </div>
  )
}

function NavLink({ p, on }: { p: (typeof PAGES)[number]; on: boolean }) {
  return (
    <a href={'#' + p.id} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
      <p.icon size={18} />
      <span>{p.label}</span>
    </a>
  )
}
