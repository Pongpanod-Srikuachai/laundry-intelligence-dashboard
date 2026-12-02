import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CONDITION_TH, Group, api, baht, pct } from '../api'
import { Card, Loading, Meter, Stat, chartAxis, useLoad } from '../ui'
import { tooltipStyle } from './DataQuality'

export default function Market() {
  const { data: m, error } = useLoad(api.market)
  if (!m) return <Loading error={error} />
  const brands = m.by_brand.filter(b => b.n >= 5)

  return (
    <>
      <div className="stats">
        <Stat label="ประกาศขายที่ใช้วิเคราะห์" value={m.listings.toLocaleString()} />
        <Stat label="ราคามัธยฐาน" value={baht(m.median_price)} note="ทุกขนาด ทุกยี่ห้อ" />
        <Stat label="ถูกระบุว่าขายแล้ว" value={pct(m.sold_rate)} note="จากคอมเมนต์ / แก้โพสต์ว่า “ขายแล้ว”" />
      </div>

      <Card title="ตั้งราคาเท่าไร ถึงขายออก" note="เทียบราคาที่ตั้งกับราคาที่โมเดลประเมิน (ประเมินแบบไม่เคยเห็นโพสต์นั้นตอนเทรน)">
        <PositionTable rows={m.by_price_position} />
        <p className="footnote">
          ราคาในโพสต์คือ “ราคาตั้งขาย” ไม่ใช่ราคาที่ตกลงกันจริง และ “ขายแล้ว” มาจากที่ผู้ขายแจ้งเอง
        </p>
      </Card>

      <div className="grid-2">
        <Card title="ราคามัธยฐานตามยี่ห้อ" note="เฉพาะยี่ห้อที่มีอย่างน้อย 5 โพสต์ · ตัวเลขท้ายแท่ง = จำนวนโพสต์">
          <div className="chart" style={{ height: 36 * brands.length + 20 }}>
            <ResponsiveContainer>
              <BarChart data={brands} layout="vertical" margin={{ top: 0, right: 40, left: 8, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="key" width={92} tick={{ ...chartAxis, fill: 'var(--text-2)' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'var(--hover)' }} contentStyle={tooltipStyle}
                  formatter={(v: number) => [baht(v), 'ราคามัธยฐาน']} />
                <Bar isAnimationActive={false} dataKey="median" fill="var(--series-1)" radius={[0, 4, 4, 0]} barSize={16}>
                  <LabelList dataKey="n" position="right" style={{ fontSize: 12, fill: 'var(--text-3)' }} formatter={(n: number) => `n=${n}`} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="ค่าเสื่อมตามอายุเครื่อง" note="ราคาต่อ 1 kg — เทียบเครื่องเล็กกับเครื่องใหญ่ได้">
          <div className="chart" style={{ height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={m.depreciation} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="age" tick={chartAxis} axisLine={false} tickLine={false}
                  tickFormatter={(a: number) => (a >= 8 ? '8+ ปี' : `${a} ปี`)} />
                <YAxis tick={chartAxis} axisLine={false} tickLine={false} tickFormatter={(v: number) => `฿${(v / 1000).toFixed(1)}k`} />
                <Tooltip cursor={{ fill: 'var(--hover)' }} contentStyle={tooltipStyle}
                  formatter={(v: number) => [baht(v) + ' / kg', 'มัธยฐาน']}
                  labelFormatter={(a: number) => `อายุ ${a >= 8 ? '8 ปีขึ้นไป' : a + ' ปี'}`} />
                <Bar isAnimationActive={false} dataKey="per_kg" fill="var(--series-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card title="ตามสภาพเครื่อง">
          <GroupTable rows={m.by_condition} label={k => CONDITION_TH[k] ?? k} />
        </Card>
        <Card title="ตามขนาด">
          <GroupTable rows={m.by_kg} label={k => k} />
        </Card>
      </div>
    </>
  )
}

function PositionTable({ rows }: { rows: Group[] }) {
  return (
    <table className="table">
      <thead>
        <tr><th>ราคาตั้งขาย</th><th className="num">โพสต์</th><th>สัดส่วนที่ขายออก</th><th className="num" /></tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.key}>
            <td>{r.key}</td>
            <td className="num">{r.n}</td>
            <td className="col-meter"><Meter value={r.sold_rate} /></td>
            <td className="num strong">{pct(r.sold_rate)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function GroupTable({ rows, label }: { rows: Group[]; label: (k: string) => string }) {
  return (
    <table className="table">
      <thead>
        <tr><th /><th className="num">โพสต์</th><th className="num">ราคามัธยฐาน</th><th className="num">ขายออก</th></tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.key}>
            <td>{label(r.key)}</td>
            <td className="num">{r.n}</td>
            <td className="num">{baht(r.median)}</td>
            <td className="num">{pct(r.sold_rate)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
