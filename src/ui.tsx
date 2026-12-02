import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { ReactNode, useEffect, useState } from 'react'

export function useLoad<T>(fn: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fn().then(setData).catch(e => setError(String(e.message ?? e)))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return { data, error }
}

export function Loading({ error }: { error: string | null }) {
  if (error) {
    return (
      <div className="state state-error">
        <b>โหลดข้อมูลไม่ได้</b>
        <p>{error}</p>
        <p className="muted">
          ปิดแล้วรันใหม่ด้วย <code>npm run dev</code> (เปิดทั้ง API และหน้าเว็บพร้อมกัน)
        </p>
      </div>
    )
  }
  return <div className="state muted">กำลังโหลด…</div>
}

export type Delta = { text: string; up: boolean; good: boolean }

export function Stat({ label, value, note, icon, delta, extra }:
  { label: string; value: ReactNode; note?: ReactNode; icon?: ReactNode; delta?: Delta; extra?: ReactNode }) {
  return (
    <div className="stat">
      <div className="stat-top">
        {icon && <span className="stat-icon">{icon}</span>}
        <span className="stat-label">{label}</span>
        {delta && (
          <span className={`delta ${delta.good ? 'good' : 'bad'}`}>
            {delta.up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{delta.text}
          </span>
        )}
      </div>
      <div className="stat-body">
        <div>
          <div className="stat-value">{value}</div>
          {note && <div className="stat-note">{note}</div>}
        </div>
        {extra && <div className="stat-extra">{extra}</div>}
      </div>
    </div>
  )
}

export function Card({ title, note, children, className = '', action }:
  { title: string; note?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`card ${className}`}>
      <header className="card-head">
        <div>
          <h2>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

/** Horizontal bar made of plain divs — used where a full chart library would be overkill. */
export function Meter({ value, max = 1, tone = 'accent' }: { value: number; max?: number; tone?: 'accent' | 'muted' | 'warn' }) {
  return (
    <span className="meter" aria-hidden>
      <span className={`meter-fill ${tone}`} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </span>
  )
}

export const chartAxis = { fontSize: 12, fill: 'var(--text-3)' }

/** Tiny trend line for KPI cards. Last point is marked so the eye lands on "now". */
export function Sparkline({ values, height = 40 }: { values: number[]; height?: number }) {
  if (values.length < 2) return null
  const w = 120, h = height, pad = 4
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * (w - pad * 2) + pad,
    h - pad - ((v - min) / span) * (h - pad * 2),
  ])
  const line = pts.map(p => p.join(',')).join(' ')
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <polygon points={`${pad},${h} ${line} ${w - pad},${h}`} className="spark-area" />
      <polyline points={line} className="spark-line" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r={3} className="spark-dot" />
    </svg>
  )
}

/** Progress ring for a single share (0–1). */
export function Ring({ value, size = 64, label }: { value: number; size?: number; label?: ReactNode }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-track" />
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-fill"
          strokeDasharray={`${c * value} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span>{label}</span>
    </div>
  )
}

/** Plain-language explanation for a technical term; shows on hover and keyboard focus. */
export function Term({ children, tip }: { children: ReactNode; tip: string }) {
  return (
    <span className="term" tabIndex={0}>
      {children}
      <span className="term-tip" role="tooltip">{tip}</span>
    </span>
  )
}
