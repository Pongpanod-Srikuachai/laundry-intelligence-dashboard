import { ArrowRight, BadgePercent, Crown, Search, TrendingDown, Wrench } from 'lucide-react'
import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { CONDITION_TH, Listing, Market, Metrics, PredictIn, PredictOut, api, baht, pct, quarterTh, thDate } from '../api'
import { Card, Delta, Loading, Ring, Sparkline, Stat, Term, chartAxis } from '../ui'
import { tooltipStyle } from './DataQuality'

type Data = { market: Market; metrics: Metrics; listings: Listing[] }

export default function Overview() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    Promise.all([api.market(), api.metrics(), api.listings()])
      .then(([market, metrics, listings]) => setData({ market, metrics, listings }))
      .catch(e => setError(String(e.message ?? e)))
  }, [])
  if (!data) return <Loading error={error} />
  return <OverviewBody {...data} />
}

function OverviewBody({ market: m, metrics: mt, listings }: Data) {
  // ---- derive every headline from data, never hard-code ----
  const lastDate = listings.reduce((a, r) => (r.date > a ? r.date : a), '')
  const quarterEnd = (p: string) => {
    const [y, n] = p.split('Q').map(Number)
    return new Date(Date.UTC(y, n * 3, 0)).toISOString().slice(0, 10)
  }
  // A quarter still in progress would look like a drop, so trends use complete quarters only.
  const qs = m.by_quarter.filter(q => quarterEnd(q.period) <= lastDate)
  const [prev, cur] = [qs[qs.length - 2], qs[qs.length - 1]]
  const curLabel = quarterTh(cur.period)
  const avgPerKg = qs.reduce((a, q) => a + q.per_kg, 0) / qs.length

  const dep = [...m.depreciation].sort((a, b) => a.age - b.age)
  const depYears = dep[dep.length - 1].age - dep[0].age
  const depPerYear = 1 - Math.pow(dep[dep.length - 1].per_kg / dep[0].per_kg, 1 / depYears)
  const keepAt5 = (dep.find(d => d.age === 5)?.per_kg ?? dep[dep.length - 1].per_kg) / dep[0].per_kg

  const [cheap, , pricey] = m.by_price_position
  const soldGap = cheap.sold_rate - pricey.sold_rate

  const good = m.by_condition.find(c => c.key === 'good')
  const repair = m.by_condition.find(c => c.key === 'repair')
  const repairDiscount = good && repair ? 1 - repair.median / good.median : null

  const brands = m.by_brand.filter(b => b.n >= 5)
  const [topBrand, lowBrand] = [brands[0], brands[brands.length - 1]]

  const change = (a: number, b: number, asPoints = false): Delta => {
    const d = asPoints ? a - b : a / b - 1
    return { text: `${d >= 0 ? '+' : ''}${asPoints ? (d * 100).toFixed(0) + ' จุด' : pct(d, 1)}`, up: d >= 0, good: d >= 0 }
  }
  const trend = qs.map(q => ({ ...q, label: quarterTh(q.period) }))

  return (
    <>
      {/* ---------- 1. the answer first ---------- */}
      <section className="hero">
        <div className="hero-main">
          <span className="eyebrow">สรุปจาก {m.listings} ประกาศขาย · {quarterTh(m.by_quarter[0].period)} – {quarterTh(m.by_quarter[m.by_quarter.length - 1].period)}</span>
          <h2 className="hero-title">
            เครื่องซักหยอดเหรียญมือสอง<br />ราคากลาง <em>{baht(m.median_price)}</em> ต่อเครื่อง
          </h2>
          <ul className="insights">
            <Insight icon={<TrendingDown size={18} />} big={`ปีละ ${pct(depPerYear)}`}
              text={`มูลค่าลดลงเฉลี่ยต่อปี — อายุ 5 ปี เหลือราว ${pct(keepAt5)} ของเครื่องใหม่`} />
            <Insight icon={<BadgePercent size={18} />} big={`+${(soldGap * 100).toFixed(0)} จุด`}
              text={`ตั้งราคาถูกกว่าราคาประเมิน ขายออก ${pct(cheap.sold_rate)} เทียบกับ ${pct(pricey.sold_rate)} ของที่ตั้งแพง`} />
            {repairDiscount != null && (
              <Insight icon={<Wrench size={18} />} big={`−${pct(repairDiscount)}`}
                text={`เครื่องที่ต้องซ่อม ราคาต่ำกว่าเครื่องสภาพดี (${baht(repair!.median)} vs ${baht(good!.median)})`} />
            )}
            <Insight icon={<Crown size={18} />} big={topBrand.key}
              text={`แพงที่สุด ${baht(topBrand.median)} · ถูกที่สุดคือ ${lowBrand.key} ${baht(lowBrand.median)}`} />
          </ul>
        </div>
        <QuickEstimate market={m} />
      </section>

      {/* ---------- 2. vital signs ---------- */}
      <section className="stats stats-4">
        <Stat label={`ประกาศขาย ${curLabel}`} value={cur.n.toLocaleString()} delta={change(cur.n, prev.n)}
          note={`เทียบ ${quarterTh(prev.period)}`} extra={<Sparkline values={qs.map(q => q.n)} />} />
        <Stat label={`ราคาต่อ kg ${curLabel}`} value={baht(cur.per_kg)} delta={change(cur.per_kg, prev.per_kg)}
          note={`เทียบ ${quarterTh(prev.period)}`} extra={<Sparkline values={qs.map(q => q.per_kg)} />} />
        <Stat label={`ขายออก ${curLabel}`} value={pct(cur.sold_rate)} delta={change(cur.sold_rate, prev.sold_rate, true)}
          note={`เทียบ ${quarterTh(prev.period)}`} extra={<Sparkline values={qs.map(q => q.sold_rate)} />} />
        <Stat label="ประเมินราคาแม่น" value={<>{pct(mt.model.within_30)}</>}
          note={<Term tip="จากการทดสอบกับประกาศใหม่ที่โมเดลไม่เคยเห็น: ราคาที่ประเมิน ห่างจากราคาจริงไม่เกิน 30%">ทายคลาดไม่เกิน ±30%</Term>}
          extra={<Ring value={mt.model.within_30} size={56} label={`${Math.round(mt.model.within_30 * 4)} ใน 4`} />} />
      </section>

      {/* ---------- 3. why: each title is the takeaway ---------- */}
      <div className="grid-main">
        <Card title={`ราคาต่อ kg ไตรมาสล่าสุด${cur.per_kg >= avgPerKg ? 'สูงกว่า' : 'ต่ำกว่า'}ค่าเฉลี่ย ${pct(Math.abs(cur.per_kg / avgPerKg - 1))}`}
          note="ราคามัธยฐานต่อ 1 kg รายไตรมาส · เส้นประ = ค่าเฉลี่ยทั้งช่วง">
          <div className="chart" style={{ height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={trend} margin={{ top: 14, right: 12, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="label" tick={chartAxis} axisLine={false} tickLine={false} tickMargin={8} interval="preserveStartEnd" />
                <YAxis tick={chartAxis} axisLine={false} tickLine={false} domain={['dataMin - 300', 'dataMax + 200']}
                  tickFormatter={(v: number) => `฿${(v / 1000).toFixed(1)}k`} />
                <ReferenceLine y={avgPerKg} stroke="var(--text-3)" strokeDasharray="4 4"
                  label={{ value: `เฉลี่ย ${baht(avgPerKg)}`, position: 'insideTopLeft', fill: 'var(--text-3)', fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--text-3)', strokeDasharray: '3 3' }}
                  formatter={(v: number) => [baht(v) + ' / kg', 'ราคามัธยฐาน']}
                  labelFormatter={(l: string, p) => `${l} · ${p?.[0]?.payload?.n ?? ''} ประกาศ`} />
                <Area isAnimationActive={false} type="linear" dataKey="per_kg" stroke="var(--series-1)" strokeWidth={2.5}
                  fill="url(#fillTrend)" dot={{ r: 3, fill: 'var(--series-1)', strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title={`ยิ่งเก่า ยิ่งถูก — เฉลี่ยลดปีละ ${pct(depPerYear)}`} note="ราคามัธยฐานต่อ 1 kg ตามอายุเครื่อง">
          <div className="chart" style={{ height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={dep} margin={{ top: 18, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="age" tick={chartAxis} axisLine={false} tickLine={false}
                  tickFormatter={(a: number) => (a >= 8 ? '8+' : String(a))} />
                <YAxis tick={chartAxis} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${(v / 1000).toFixed(1)}k`} />
                <Tooltip cursor={{ fill: 'var(--hover)' }} contentStyle={tooltipStyle}
                  formatter={(v: number) => [baht(v) + ' / kg', 'ราคามัธยฐาน']}
                  labelFormatter={(a: number) => `อายุ ${a >= 8 ? '8 ปีขึ้นไป' : a + ' ปี'}`} />
                <Bar isAnimationActive={false} dataKey="per_kg" fill="var(--series-1)" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="axis-caption">อายุเครื่อง (ปี)</div>
        </Card>
      </div>

      <div className="grid-2">
        <Card title={`${topBrand.key} แพงที่สุด, ${lowBrand.key} ถูกที่สุด`} note="ราคามัธยฐานต่อเครื่อง · ยี่ห้อที่มีอย่างน้อย 5 ประกาศ">
          <div className="chart" style={{ height: 36 * brands.length + 8 }}>
            <ResponsiveContainer>
              <BarChart data={brands} layout="vertical" margin={{ top: 0, right: 70, left: 0, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="key" width={112} tick={{ ...chartAxis, fill: 'var(--text-2)', fontSize: 13 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'var(--hover)' }} contentStyle={tooltipStyle}
                  formatter={(v: number, _n, p) => [`${baht(v)} (${p.payload.n} ประกาศ)`, 'ราคามัธยฐาน']} />
                <Bar isAnimationActive={false} dataKey="median" fill="var(--series-1)" radius={[0, 5, 5, 0]} barSize={16}>
                  <LabelList dataKey="median" position="right" formatter={(v: number) => baht(v)}
                    style={{ fontSize: 12.5, fill: 'var(--text-1)', fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="ตั้งราคาถูกกว่าตลาด ขายออกได้มากกว่า" note="สัดส่วนประกาศที่ขายออก แยกตามราคาที่ตั้งเทียบกับราคาประเมิน">
          <div className="tiles">
            {m.by_price_position.map((r, i) => (
              <div key={r.key} className={`tile ${i === 0 ? 'tile-best' : ''}`}>
                <div className="tile-label">{['ถูกกว่า', 'ใกล้เคียง', 'แพงกว่า'][i]}<small>{['>10%', '±10%', '>10%'][i]}</small></div>
                <div className="tile-bar"><span style={{ height: `${r.sold_rate * 100}%` }} /></div>
                <div className="tile-value">{pct(r.sold_rate)}</div>
                <div className="tile-n">{r.n} ประกาศ</div>
              </div>
            ))}
          </div>
          <p className="footnote">
            <Term tip="ราคาที่โมเดลประเมินให้แต่ละประกาศ โดยไม่เคยเห็นประกาศนั้นตอนเรียนรู้ (cross-validation)">ราคาประเมิน</Term>
            {' '}มาจากโมเดลตัวเดียวกับหน้า “ประเมินราคา”
          </p>
        </Card>
      </div>

      {/* ---------- 4. the evidence ---------- */}
      <ListingsTable rows={listings} />
    </>
  )
}

function Insight({ icon, big, text }: { icon: ReactNode; big: string; text: string }) {
  return (
    <li className="insight">
      <span className="insight-icon">{icon}</span>
      <div>
        <b>{big}</b>
        <p>{text}</p>
      </div>
    </li>
  )
}

function QuickEstimate({ market }: { market: Market }) {
  const [form, setForm] = useState<PredictIn>({ brand: 'LG', kind: 'washer', capacity_kg: 10, age_years: 2, condition: 'good', coin_op: true })
  const [res, setRes] = useState<PredictOut | null>(null)
  const [busy, setBusy] = useState(false)
  const run = (f: PredictIn) => {
    setBusy(true)
    api.predict(f).then(setRes).catch(() => setRes(null)).finally(() => setBusy(false))
  }
  useEffect(() => { run(form) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const submit = (e: FormEvent) => { e.preventDefault(); run(form) }
  const set = <K extends keyof PredictIn>(k: K, v: PredictIn[K]) => setForm(f => ({ ...f, [k]: v }))

  return (
    <form className="quick" onSubmit={submit}>
      <div className="quick-title">เครื่องของคุณควรขายเท่าไร?</div>
      <div className="quick-grid">
        <label>ยี่ห้อ
          <select value={form.brand} onChange={e => set('brand', e.target.value)}>
            {market.options.brands.map(b => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label>ขนาด
          <select value={form.capacity_kg} onChange={e => set('capacity_kg', Number(e.target.value))}>
            {[8, 9, 10, 12, 13, 15, 18, 20, 25].map(k => <option key={k} value={k}>{k} kg</option>)}
          </select>
        </label>
        <label>อายุ
          <select value={form.age_years ?? 0} onChange={e => set('age_years', Number(e.target.value))}>
            {[0, 1, 2, 3, 4, 5, 6, 8].map(a => <option key={a} value={a}>{a === 0 ? 'ไม่ถึง 1 ปี' : `${a} ปี`}</option>)}
          </select>
        </label>
        <label>สภาพ
          <select value={form.condition} onChange={e => set('condition', e.target.value as PredictIn['condition'])}>
            {(['good', 'fair', 'repair'] as const).map(c => <option key={c} value={c}>{CONDITION_TH[c]}</option>)}
          </select>
        </label>
      </div>
      <button className="button" disabled={busy}>{busy ? 'กำลังคำนวณ…' : 'ประเมินราคา'}</button>
      <div className="quick-result" aria-live="polite">
        {res ? (
          <>
            <div className="quick-price">{baht(res.estimate)}</div>
            <div className="quick-range">ช่วงที่สมเหตุสมผล {baht(res.low)} – {baht(res.high)}</div>
            <a href="#estimate" className="quick-link">ดูประกาศที่ใกล้เคียง <ArrowRight size={14} /></a>
          </>
        ) : <div className="quick-range">—</div>}
      </div>
    </form>
  )
}

const PAGE = 8

function ListingsTable({ rows }: { rows: Listing[] }) {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<'all' | 'washer' | 'dryer'>('all')
  const [limit, setLimit] = useState(PAGE)
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return rows.filter(r => (kind === 'all' || r.kind === kind) &&
      (!s || `${r.brand} ${r.province} ${r.text}`.toLowerCase().includes(s)))
  }, [rows, q, kind])

  return (
    <Card title="ประกาศล่าสุด" note="สีเขียว = ตั้งราคาถูกกว่าราคาประเมินเกิน 10% · สีส้ม = แพงกว่าเกิน 10%"
      action={
        <div className="table-tools">
          <label className="search">
            <Search size={15} />
            <input value={q} onChange={e => { setQ(e.target.value); setLimit(PAGE) }} placeholder="ค้นหายี่ห้อ จังหวัด…" aria-label="ค้นหาประกาศ" />
          </label>
          <div className="seg" role="group" aria-label="ประเภทเครื่อง">
            {([['all', 'ทั้งหมด'], ['washer', 'ซัก'], ['dryer', 'อบ']] as const).map(([k, l]) => (
              <button type="button" key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setLimit(PAGE) }}>{l}</button>
            ))}
          </div>
        </div>
      }>
      <div className="table-scroll">
        <table className="table table-listings">
          <thead>
            <tr>
              <th>เครื่อง</th><th>สภาพ</th><th className="num">อายุ</th><th>จังหวัด</th>
              <th className="num">ราคาตั้ง</th><th className="num">ราคาประเมิน</th><th className="num">ต่าง</th><th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, limit).map(r => (
              <tr key={r.id} title={r.text}>
                <td>
                  <div className="machine">
                    <span className={`machine-dot ${r.kind}`} aria-hidden />
                    <div>
                      <b>{r.brand} · {r.capacity_kg} kg</b>
                      <small>{r.kind === 'dryer' ? 'เครื่องอบ' : 'เครื่องซัก'} · {thDate(r.date)}</small>
                    </div>
                  </div>
                </td>
                <td>{CONDITION_TH[r.condition] ?? r.condition}</td>
                <td className="num">{r.age_years == null ? '—' : `${r.age_years} ปี`}</td>
                <td>{r.province}</td>
                <td className="num strong">{baht(r.price)}</td>
                <td className="num muted">{baht(r.estimate)}</td>
                <td className="num">
                  <span className={`vs ${r.vs_estimate > 0.1 ? 'over' : r.vs_estimate < -0.1 ? 'under' : ''}`}>
                    {r.vs_estimate > 0 ? '+' : ''}{pct(r.vs_estimate)}
                  </span>
                </td>
                <td><span className={`pill ${r.sold ? 'pill-sold' : ''}`}>{r.sold ? 'ขายแล้ว' : 'ยังไม่ระบุ'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-foot">
        <span className="muted">แสดง {Math.min(limit, filtered.length)} จาก {filtered.length} ประกาศ</span>
        {limit < filtered.length && <button type="button" className="link" onClick={() => setLimit(l => l + PAGE * 2)}>แสดงเพิ่ม</button>}
      </div>
    </Card>
  )
}
