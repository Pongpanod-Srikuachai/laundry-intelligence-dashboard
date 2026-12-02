// Start API (FastAPI) + web (Vite) together with one command: `npm run dev`.
// Runs the data pipeline first if artifacts are missing.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const PY = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3')
// UTF-8 + unbuffered so Thai log lines (e.g. the first admin password) always reach the terminal.
const opts = {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
}

if (!existsSync('artifacts/metrics.json') || !existsSync('artifacts/listings.json')) {
  console.log('[dev] artifacts missing → running pipeline (ml.clean + ml.train)')
  for (const mod of ['ml.clean', 'ml.train']) {
    const r = spawnSync(PY, ['-m', mod], opts)
    if (r.status !== 0) {
      console.error(`[dev] ${mod} failed. Did you run: pip install -r ml/requirements.txt ?`)
      process.exit(1)
    }
  }
}

const procs = [
  spawn(PY, ['-m', 'uvicorn', 'ml.api:app', '--port', '8000', '--reload', '--reload-dir', 'ml'], opts),
  spawn('npx', ['vite', '--host', '0.0.0.0'], opts),
]
// On Windows the processes run under a shell, and p.kill() would only stop that shell and leave
// uvicorn workers orphaned on port 8000 — so kill the whole process tree.
const killTree = p => {
  if (p.exitCode !== null) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' })
  else p.kill()
}
const stop = () => { procs.forEach(killTree); process.exit() }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
procs.forEach(p => p.on('exit', code => { if (code) { console.error('[dev] a process exited with', code); stop() } }))
