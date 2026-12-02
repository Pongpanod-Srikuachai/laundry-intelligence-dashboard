import { Calculator, ChartColumn, Eye, EyeOff, Lock, ShieldCheck, User as UserIcon, WashingMachine } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { User, api, session } from '../api'

export default function Login({ onLogin, notice }: { onLogin: (u: User) => void; notice?: string }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) { setError('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน'); return }
    setBusy(true); setError(null)
    try {
      const res = await api.login(username.trim(), password)
      session.set(res.token)
      onLogin(res.user)
    } catch (x) {
      const msg = String((x as Error).message)
      setError(msg.includes('Failed to fetch') || msg.startsWith('5') ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจว่ารัน npm run dev อยู่' : msg)
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <aside className="login-brand">
        <div className="login-logo">
          <span className="brand-mark"><WashingMachine size={20} /></span>
          <span className="brand-name">Laundry<span>IQ</span></span>
        </div>
        <div className="login-pitch">
          <h1>รู้ราคาที่สมเหตุสมผล<br />ก่อนซื้อหรือขายเครื่องซักมือสอง</h1>
          <p>วิเคราะห์จากประกาศขายจริงในกลุ่มคนทำร้านสะดวกซัก พร้อมบอกว่าประเมินแม่นแค่ไหน</p>
          <ul>
            <li><span><Calculator size={17} /></span>ประเมินราคาจากยี่ห้อ ขนาด อายุ และสภาพ</li>
            <li><span><ChartColumn size={17} /></span>ดูแนวโน้มราคาและสิ่งที่ทำให้ขายออก</li>
            <li><span><ShieldCheck size={17} /></span>ทุกตัวเลขบอกที่มาและความคลาดเคลื่อน</li>
          </ul>
        </div>
        <div className="login-foot">ข้อมูลเก็บโดยได้รับอนุญาตจากแอดมินกลุ่ม · ไม่มีชื่อหรือเบอร์โทรของผู้โพสต์</div>
      </aside>

      <main className="login-main">
        <form className="login-card" onSubmit={submit} noValidate>
          <div className="login-mobile-logo">
            <span className="brand-mark"><WashingMachine size={18} /></span>
            <span className="brand-name">Laundry<span>IQ</span></span>
          </div>
          <h2>เข้าสู่ระบบ</h2>
          <p className="login-sub">ใช้บัญชีที่ผู้ดูแลระบบสร้างให้</p>

          {notice && !error && <div className="login-notice">{notice}</div>}
          {error && <div className="login-error" role="alert">{error}</div>}

          <label className="field">
            <span>ชื่อผู้ใช้</span>
            <div className="field-box">
              <UserIcon size={17} />
              <input autoFocus autoComplete="username" value={username}
                onChange={e => setUsername(e.target.value)} placeholder="เช่น admin" />
            </div>
          </label>

          <label className="field">
            <span>รหัสผ่าน</span>
            <div className="field-box">
              <Lock size={17} />
              <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
                onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
              <button type="button" className="field-eye" onClick={() => setShow(s => !s)}
                aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          <button className="button login-submit" disabled={busy}>
            {busy ? <span className="spinner" aria-hidden /> : null}
            {busy ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}
          </button>

          <details className="login-help">
            <summary>ยังไม่มีบัญชี / ลืมรหัสผ่าน?</summary>
            <p>
              ติดต่อผู้ดูแลระบบ ผู้ดูแลเพิ่มหรือรีเซ็ตรหัสได้ด้วยคำสั่ง
              <code>python -m ml.auth add ชื่อผู้ใช้</code>
            </p>
          </details>
        </form>
      </main>
    </div>
  )
}
