import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { FIELD_TH, Quality, api, pct, thDate } from '../api'
import { Card, Loading, Meter, Stat, chartAxis, useLoad } from '../ui'

export default function DataQuality() {
  const { data: q, error } = useLoad(api.quality)
  if (!q) return <Loading error={error} />
  const rejectedTotal = q.total_posts - q.usable_posts
  const maxReason = Math.max(...q.rejected.map(r => r.count))

  return (
    <>
      <div className="stats">
        <Stat label="โพสต์ที่เก็บมา" value={q.total_posts.toLocaleString()} note={`${thDate(q.date_from)} – ${thDate(q.date_to)}`} />
        <Stat label="ใช้เทรนโมเดลได้" value={q.usable_posts.toLocaleString()} note={`${pct(q.usable_rate)} ของทั้งหมด`} />
        <Stat label="ตัดทิ้ง" value={rejectedTotal.toLocaleString()} note="ทุกโพสต์มีเหตุผลกำกับ" />
      </div>

      <div className="grid-2">
        <Card title="ทำไมโพสต์ถูกตัดทิ้ง" note="ตรวจตามลำดับ — โพสต์ติดกฎข้อแรกที่ไม่ผ่าน">
          <table className="table">
            <tbody>
              {q.rejected.map(r => (
                <tr key={r.reason}>
                  <td>{r.label}</td>
                  <td className="col-meter"><Meter value={r.count} max={maxReason} tone="muted" /></td>
                  <td className="num">{r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="ช่องข้อมูลที่หายบ่อย" note="คิดเฉพาะโพสต์ประกาศขายเครื่อง — ช่องไหนหายมาก ให้ผู้เก็บข้อมูลถามเพิ่ม">
          <table className="table">
            <tbody>
              {Object.entries(q.missing_rate).sort((a, b) => b[1] - a[1]).map(([field, rate]) => (
                <tr key={field}>
                  <td>{FIELD_TH[field] ?? field}</td>
                  <td className="col-meter"><Meter value={rate} tone={rate > 0.25 ? 'warn' : 'muted'} /></td>
                  <td className="num">{pct(rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="footnote">
            อายุเครื่องว่างหลายโพสต์ โมเดลจะเติมด้วยค่ามัธยฐาน และใช้ “ไม่ระบุอายุ” เป็นฟีเจอร์ด้วย
          </p>
        </Card>
      </div>

      <Card title="จำนวนโพสต์รายไตรมาส" note="แท่งเทา = เก็บมาทั้งหมด, แท่งน้ำเงิน = ผ่านการคัดกรอง">
        <div className="chart" style={{ height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={q.by_quarter} barGap={2} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis dataKey="period" tick={chartAxis} axisLine={false} tickLine={false} />
              <YAxis tick={chartAxis} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: 'var(--hover)' }} contentStyle={tooltipStyle} />
              <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }} />
              <Bar isAnimationActive={false} dataKey="total" name="ทั้งหมด" fill="var(--series-muted)" radius={[4, 4, 0, 0]} />
              <Bar isAnimationActive={false} dataKey="usable" name="ใช้ได้" fill="var(--series-1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Examples q={q} />
    </>
  )
}

function Examples({ q }: { q: Quality }) {
  return (
    <Card title="ตัวอย่างโพสต์ที่ถูกตัดทิ้ง" note="ไฟล์เต็มอยู่ที่ data/clean/rejected.csv">
      <ul className="quotes">
        {q.examples_rejected.map(e => (
          <li key={e.label}>
            <span className="tag">{e.label}</span>
            <q>{e.text}</q>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export const tooltipStyle = {
  background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8,
  fontSize: 13, color: 'var(--text-1)', boxShadow: '0 4px 16px rgb(0 0 0 / 0.08)',
}
