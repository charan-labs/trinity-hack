import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';

const WORKSPACE = process.cwd();
const CLUSTER_ENTRY = path.join(WORKSPACE, 'backend', 'dist', 'cluster.js');

const mockSiteContent = JSON.stringify({
  status: 'LIVE',
  items: [{ date: 'Dec 26, 2026', title: 'Inauguration & Problem Statement Release', tag: 'Urgent' }],
});

function makeTursoResult(cols, rows) {
  return {
    type: 'ok',
    response: {
      type: 'execute',
      result: {
        cols: cols.map((name) => ({ name })),
        rows: rows.map((r) =>
          r.map((v) => (v === null ? { type: 'null' } : { type: 'text', value: String(v) })),
        ),
      },
    },
  };
}

const tursoServer = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  await new Promise((r) => setTimeout(r, 8));

  const results = (body.requests || []).map((item) => {
    if (item.type === 'close') return { type: 'ok' };
    const sql = String(item.stmt?.sql || '');
    if (sql.includes('COUNT(*) AS cnt')) return makeTursoResult(['cnt'], [['1']]);
    if (sql.includes('FROM users WHERE')) return makeTursoResult(['id'], [['1']]);
    if (sql.includes('FROM site_content WHERE key')) {
      return makeTursoResult(['content_json', 'updated_at'], [[mockSiteContent, '2026-12-19T00:00:00.000Z']]);
    }
    if (sql.includes('FROM academic_options')) {
      return makeTursoResult(
        ['id', 'kind', 'value'],
        [
          ['1', 'COURSE', 'B.Tech'],
          ['2', 'DEPARTMENT', 'CSE'],
          ['3', 'TEAM_ROLE', 'Developer'],
        ],
      );
    }
    if (sql.includes('FROM problem_statements')) {
      if (sql.includes('DISTINCT domain')) return makeTursoResult(['domain'], [['AI & ML']]);
      if (sql.includes('DISTINCT category')) return makeTursoResult(['category'], [['Software']]);
      return makeTursoResult(
        [
          'id',
          'ps_id',
          'title',
          'description',
          'domain',
          'organization',
          'category',
          'eligibility',
          'attachment_url',
          'attachment_name',
          'release_year',
          'status',
          'published_by_email',
          'published_at',
          'created_at',
          'updated_at',
        ],
        [
          [
            '1',
            'TH2K26-PS-001',
            'Smart Campus Energy Optimizer',
            'Optimize campus energy usage.',
            'AI & ML',
            'Trinity College',
            'Software',
            'All',
            '',
            '',
            '2026',
            'PUBLISHED',
            'dev@trinity.edu',
            '2026-12-19T00:00:00.000Z',
            '2026-12-19T00:00:00.000Z',
            '2026-12-19T00:00:00.000Z',
          ],
        ],
      );
    }
    if (sql.includes('FROM official_templates')) {
      return makeTursoResult(
        ['filename', 'file_size', 'uploaded_by_email', 'updated_at'],
        [['template.pdf', '102400', 'dev@trinity.edu', '2026-12-19T00:00:00.000Z']],
      );
    }
    return makeTursoResult([], []);
  });

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ results }));
});

await new Promise((resolve) => tursoServer.listen(4299, '127.0.0.1', resolve));

function startClusterInstance(port, instanceId) {
  return spawn(process.execPath, [CLUSTER_ENTRY], {
    env: {
      ...process.env,
      PORT: String(port),
      RENDER_INSTANCE_ID: instanceId,
      CLUSTER_WORKERS: '2',
      MAX_ACTIVE_REQUESTS: '150000',
      TURSO_URL: 'http://127.0.0.1:4299',
      TURSO_TOKEN: 'load-test-token',
      SESSION_SECRET: 'load-test-session-secret-32-chars-min',
      DEV_NAME: 'Dev',
      DEV_EMAIL: 'dev@trinity.edu',
      DEV_INITIAL_PASSWORD: 'LoadTestPassword!123',
      RATE_LIMIT_PUBLIC_MAX: '500000',
      RATE_LIMIT_AUTHED_MAX: '500000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

const p1 = startClusterInstance(4201, 'trinity-hack-backend');
const p2 = startClusterInstance(4202, 'trinity-hack');

const agent1 = new http.Agent({ keepAlive: true, maxSockets: 512 });
const agent2 = new http.Agent({ keepAlive: true, maxSockets: 512 });

function httpGet(port, agent, reqPath) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method: 'GET',
        agent,
        headers: { 'Accept-Encoding': 'gzip' },
        timeout: 30000,
      },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => {
          resolve({ status: res.statusCode || 200, dt: performance.now() - t0 });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, dt: performance.now() - t0 });
    });
    req.on('error', () => {
      resolve({ status: 0, dt: performance.now() - t0 });
    });
    req.end();
  });
}

async function waitHealthy(port) {
  for (let i = 0; i < 60; i++) {
    const res = await httpGet(port, port === 4201 ? agent1 : agent2, '/api/health');
    if (res.status === 200) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Cluster on port ${port} failed to become healthy`);
}

const endpoints = [
  '/api/public/site-content?key=HERO_PULSE',
  '/api/problem-statements',
  '/api/registration-options',
  '/api/public/idea-ppt',
  '/api/public/guidelines',
  '/api/health',
];

async function runStage(concurrency) {
  const latencies = new Float64Array(concurrency);
  let okCount = 0;
  let err4xx = 0;
  let err5xx = 0;
  let netErr = 0;
  let sumLatency = 0;
  const byInstance = { primary: 0, secondary: 0 };

  const startedAt = performance.now();

  await Promise.all(
    Array.from({ length: concurrency }, async (_, i) => {
      const usePrimary = i % 2 === 0;
      const port = usePrimary ? 4201 : 4202;
      const agent = usePrimary ? agent1 : agent2;
      const ep = endpoints[i % endpoints.length];
      const { status, dt } = await httpGet(port, agent, ep);
      latencies[i] = dt;
      sumLatency += dt;
      if (usePrimary) byInstance.primary += 1;
      else byInstance.secondary += 1;
      if (status === 0) netErr += 1;
      else if (status >= 500) err5xx += 1;
      else if (status >= 400) err4xx += 1;
      else okCount += 1;
    }),
  );

  const durationSec = (performance.now() - startedAt) / 1000;
  const sorted = Array.from(latencies).sort((a, b) => a - b);
  const pct = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;

  return {
    concurrency,
    totalRequests: concurrency,
    durationSec: Number(durationSec.toFixed(2)),
    throughputRps: Math.round(concurrency / durationSec),
    okCount,
    err4xx,
    err5xx,
    netErr,
    errorRatePct: Number((((err4xx + err5xx + netErr) / concurrency) * 100).toFixed(3)),
    latencyMs: {
      avg: Number((sumLatency / concurrency).toFixed(2)),
      p95: Number(pct(0.95).toFixed(2)),
      p99: Number(pct(0.99).toFixed(2)),
      max: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
    },
    distribution: byInstance,
  };
}

try {
  await Promise.all([waitHealthy(4201), waitHealthy(4202)]);

  const stages = [1000, 5000, 10000, 25000, 50000, 100000];
  const results = [];
  for (const concurrency of stages) {
    const stageRes = await runStage(concurrency);
    results.push(stageRes);
  }

  const [h1, h2] = await Promise.all([
    fetch('http://127.0.0.1:4201/api/health?details=1').then((r) => r.json()),
    fetch('http://127.0.0.1:4202/api/health?details=1').then((r) => r.json()),
  ]);

  console.log(JSON.stringify({ stages: results, primaryHealth: h1, secondaryHealth: h2 }, null, 2));
} finally {
  agent1.destroy();
  agent2.destroy();
  p1.kill('SIGTERM');
  p2.kill('SIGTERM');
  tursoServer.close();
}
