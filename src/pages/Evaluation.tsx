import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { CONDITION_TH, FIELD_TH, api, baht, pct, thDate } from '../api'
import { Card, Loading, Meter, chartAxis, useLoad } from '../ui'
import { tooltipStyle } from './DataQuality'

export default function Evaluation() {
  const { data: m, error } = useLoad(api.metrics)
  if (!m) return <Loading error={error} />
  const better = m.served === 'model'
  const maxPrice = Math.max(...m.scatter.flatMap(p => [p.actual, p.predicted]))
  const maxImp = Math.max(...Object.values(m.feature_importance))

  return (
    <>
      <div className={`verdict ${better ? 'ok' : 'warn'}`}>
        <b>{better ? 'โมเดลชนะ baseline — ใช้งานโมเดล' : 'โมเดลยังไม่ชนะ baseline — ระบบใช้ค่ามัธยฐานแทน'}</b>
        <span>
          ทายคลาดเฉลี่ย {baht(m.model.mae)} เทียบกับ {baht(m.baseline.mae)} ของ baseline
          ({better ? 'ลดลง' : 'เพิ่มขึ้น'} {pct(Math.abs(1 - m.model.mae / m.baseline.mae))})
        </span>
      </div>

      <Card title="วิธีทดสอบ" note="แบ่งตามเวลา ไม่สุ่มปน — เหมือนตอนใช้งานจริงที่ต้องทายโพสต์ในอนาคต">
        <div className="split">
          <div className="split-train" style={{ flex: m.train_rows }}>
            <b>เทรน {m.train_rows} โพสต์</b>
            <span>{thDate(m.train_period[0])} – {thDate(m.train_period[1])}</span>
          </div>
          <div className="split-test" style={{ flex: m.test_rows }}>
            <b>ทดสอบ {m.test_rows}</b>
            <span>{thDate(m.test_period[0])} – {thDate(m.test_period[1])}</span>
          </div>
        </div>
      </Card>

      <div className="grid-2">
        <Card title="Baseline เทียบกับโมเดล" note="Baseline = ราคามัธยฐานของประเภทและขนาดเดียวกัน">
          <table className="table">
            <thead><tr><th>ตัวชี้วัด</th><th className="num">Baseline</th><th className="num">โมเดล</th></tr></thead>
            <tbody>
              <Row label="MAE — คลาดเฉลี่ยกี่บาท" hint="ยิ่งต่ำยิ่งดี" b={baht(m.baseline.mae)} mo={baht(m.model.mae)} win={m.model.mae < m.baseline.mae} />
              <Row label="MAPE — คลาดเฉลี่ยกี่ %" hint="ยิ่งต่ำยิ่งดี" b={pct(m.baseline.mape)} mo={pct(m.model.mape)} win={m.model.mape < m.baseline.mape} />
              <Row label="ทายคลาดไม่เกิน ±15%" hint="ยิ่งสูงยิ่งดี" b={pct(m.baseline.within_15)} mo={pct(m.model.within_15)} win={m.model.within_15 > m.baseline.within_15} />
              <Row label="ทายคลาดไม่เกิน ±30%" hint="ยิ่งสูงยิ่งดี" b={pct(m.baseline.within_30)} mo={pct(m.model.within_30)} win={m.model.within_30 > m.baseline.within_30} />
            </tbody>
          </table>
        </Card>

        <Card title="ราคาจริงเทียบกับที่ทาย" note="ชุดทดสอบ · จุดยิ่งใกล้เส้นทแยงยิ่งแม่น">
          <div className="chart" style={{ height: 260 }}>
            <ResponsiveContainer>
              <ScatterChart margin={{ top: 8, right: 12, left: -4, bottom: 4 }}>
                <CartesianGrid stroke="var(--grid)" />
                <XAxis type="number" dataKey="actual" name="ราคาจริง" domain={[0, maxPrice]} tick={chartAxis}
                  tickFormatter={k} axisLine={false} tickLine={false} />
                <YAxis type="number" dataKey="predicted" name="ที่ทาย" domain={[0, maxPrice]} tick={chartAxis}
                  tickFormatter={k} axisLine={false} tickLine={false} />
                <ReferenceLine segment={[{ x: 0, y: 0 }, { x: maxPrice, y: maxPrice }]} stroke="var(--text-3)" strokeDasharray="4 4" />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => baht(v)} cursor={{ strokeDasharray: '3 3' }} />
                <Scatter isAnimationActive={false} data={m.scatter} fill="var(--series-1)" fillOpacity={0.7} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid-2">
        <Card title="อะไรมีผลต่อราคามากที่สุด" note="Feature importance จาก Random Forest">
          <table className="table">
            <tbody>
              {Object.entries(m.feature_importance).map(([f, v]) => (
                <tr key={f}>
                  <td>{FIELD_TH[f] ?? f}</td>
                  <td className="col-meter"><Meter value={v} max={maxImp} /></td>
                  <td className="num">{pct(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="แม่นแค่ไหนในแต่ละสภาพ" note="MAPE แยกกลุ่ม — กลุ่มไหนสูง คือกลุ่มที่ควรเก็บข้อมูลเพิ่ม">
          <table className="table">
            <tbody>
              {Object.entries(m.mape_by_condition).map(([c, v]) => (
                <tr key={c}>
                  <td>{CONDITION_TH[c] ?? c}</td>
                  <td className="col-meter"><Meter value={v} max={0.6} tone={v > 0.25 ? 'warn' : 'muted'} /></td>
                  <td className="num">±{pct(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card title="โพสต์ที่ทายผิดมากที่สุด" note="อ่านทีละโพสต์เพื่อหาสาเหตุ: ข้อมูลผิด (แก้ที่ตัวดึงข้อมูล) หรือโมเดลพลาด (เพิ่มฟีเจอร์ / ข้อมูล)">
        <table className="table table-worst">
          <thead><tr><th>ข้อความในโพสต์</th><th className="num">ราคาจริง</th><th className="num">ทาย</th><th className="num">คลาด</th></tr></thead>
          <tbody>
            {m.worst.map((w, i) => (
              <tr key={i}>
                <td className="text-cell">{w.text}</td>
                <td className="num">{baht(w.actual)}</td>
                <td className="num">{baht(w.predicted)}</td>
                <td className="num strong">{w.error_pct > 0 ? '+' : ''}{pct(w.error_pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

const k = (v: number) => `${Math.round(v / 1000)}k`

function Row({ label, hint, b, mo, win }: { label: string; hint: string; b: string; mo: string; win: boolean }) {
  return (
    <tr>
      <td>{label}<div className="hint">{hint}</div></td>
      <td className="num">{b}</td>
      <td className={`num ${win ? 'win' : ''}`}>{mo}</td>
    </tr>
  )
}

