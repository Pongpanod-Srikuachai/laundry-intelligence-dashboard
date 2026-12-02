import { FormEvent, useEffect, useState } from 'react'
import { CONDITION_TH, PredictIn, PredictOut, api, baht, pct, thDate } from '../api'
import { Card, Loading, useLoad } from '../ui'

const START: PredictIn = { brand: 'LG', kind: 'washer', capacity_kg: 10, age_years: 2, condition: 'good', coin_op: true }

export default function Estimate() {
  const { data: market, error } = useLoad(api.market)
  const [form, setForm] = useState<PredictIn>(START)
  const [ageKnown, setAgeKnown] = useState(true)
  const [result, setResult] = useState<PredictOut | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // Show a worked example on first load so the page is never empty.
  useEffect(() => { api.predict(START).then(setResult).catch(() => {}) }, [])

  if (!market) return <Loading error={error} />

  const set = <K extends keyof PredictIn>(k: K, v: PredictIn[K]) => setForm(f => ({ ...f, [k]: v }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      setResult(await api.predict({ ...form, age_years: ageKnown ? form.age_years : null }))
    } catch (x) {
      setErr(String((x as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="estimate">
      <Card title="ข้อมูลเครื่อง" className="estimate-form">
        <form onSubmit={submit} className="form">
          <label>ยี่ห้อ
            <select value={form.brand} onChange={e => set('brand', e.target.value)}>
              {market.options.brands.map(b => <option key={b}>{b}</option>)}
            </select>
          </label>

          <fieldset className="segmented">
            <legend>ประเภท</legend>
            {(['washer', 'dryer'] as const).map(k => (
              <label key={k} className={form.kind === k ? 'on' : ''}>
                <input type="radio" name="kind" checked={form.kind === k} onChange={() => set('kind', k)} />
                {k === 'washer' ? 'เครื่องซัก' : 'เครื่องอบ'}
              </label>
            ))}
          </fieldset>

          <div className="row-2">
            <label>ขนาด (kg)
              <input type="number" min={5} max={60} step={0.5} value={form.capacity_kg}
                onChange={e => set('capacity_kg', Number(e.target.value))} required />
            </label>
            <label>อายุ (ปี)
              <input type="number" min={0} max={30} step={0.5} value={form.age_years ?? 0} disabled={!ageKnown}
                onChange={e => set('age_years', Number(e.target.value))} />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={!ageKnown} onChange={e => setAgeKnown(!e.target.checked)} />
            ไม่ทราบอายุเครื่อง
          </label>

          <label>สภาพ
            <select value={form.condition} onChange={e => set('condition', e.target.value as PredictIn['condition'])}>
              {market.options.conditions.map(c => <option key={c} value={c}>{CONDITION_TH[c]}</option>)}
            </select>
          </label>

          <label className="check">
            <input type="checkbox" checked={form.coin_op} onChange={e => set('coin_op', e.target.checked)} />
            เป็นเครื่องหยอดเหรียญ
          </label>

          <button className="button" disabled={busy}>{busy ? 'กำลังคำนวณ…' : 'ประเมินราคา'}</button>
          {err && <p className="error-text">{err}</p>}
        </form>
      </Card>

      <div className="estimate-result">
        {!result ? (
          <Card title="ผลการประเมิน">
            <p className="muted">กรอกข้อมูลทางซ้ายแล้วกด “ประเมินราคา”</p>
          </Card>
        ) : (
          <>
            <Card title="ผลการประเมิน">
              <div className="price-big">{baht(result.estimate)}</div>
              <div className="price-range">
                ช่วงที่น่าจะเป็น <b>{baht(result.low)} – {baht(result.high)}</b>
              </div>
              <RangeBar r={result} />
              <p className="footnote">
                ช่วง ±{pct(result.band_pct)} มาจากชุดทดสอบ: 80% ของโพสต์จริงมีราคาคลาดจากที่ประเมินไม่เกินเท่านี้
                {result.method === 'baseline' && ' · ตอนนี้ใช้ค่ามัธยฐาน (baseline) เพราะโมเดลยังแม่นไม่พอ'}
              </p>
            </Card>

            <Card title="ประกาศจริงที่ใกล้เคียง" note="ประเภทและขนาดเดียวกัน อายุใกล้กันที่สุด — ใช้เทียบกับตัวเลขข้างบน">
              {result.comparables.length === 0 ? <p className="muted">ไม่มีประกาศที่ใกล้เคียง</p> : (
                <ul className="comps">
                  {result.comparables.map((c, i) => (
                    <li key={i}>
                      <div className="comp-top">
                        <b>{baht(c.price)}</b>
                        <span className={`pill ${c.sold ? 'pill-sold' : ''}`}>{c.sold ? 'ขายแล้ว' : 'ยังไม่ระบุว่าขาย'}</span>
                        <span className="muted">{thDate(c.date)}</span>
                      </div>
                      <p>{c.text}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  )
}

function RangeBar({ r }: { r: PredictOut }) {
  const lo = r.low * 0.85, hi = r.high * 1.15
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  return (
    <div className="rangebar" aria-hidden>
      <span className="rangebar-band" style={{ left: x(r.low), width: `calc(${x(r.high)} - ${x(r.low)})` }} />
      <span className="rangebar-mark" style={{ left: x(r.estimate) }} />
      {r.comparables.map((c, i) => c.price > lo && c.price < hi &&
        <span key={i} className="rangebar-comp" style={{ left: x(c.price) }} title={baht(c.price)} />)}
    </div>
  )
}
