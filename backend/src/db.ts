import crypto from 'node:crypto';

export interface TursoArg {
  type: 'text' | 'integer' | 'null';
  value?: string;
}

export interface TursoStatement {
  sql: string;
  args?: TursoArg[];
}

interface TursoCell {
  type: string;
  value?: string | number | null;
}

export interface TursoResultItem {
  type: 'ok' | 'error';
  error?: { message: string };
  response?: {
    type: string;
    result?: {
      cols: Array<{ name: string }>;
      rows: TursoCell[][];
    };
  };
}

interface TursoPipelineResponse {
  results?: TursoResultItem[];
}

export type DbRow = Record<string, string | number | null>;

const DB_MAX_CONCURRENT = Math.max(
  8,
  Number.parseInt(process.env.DB_MAX_CONCURRENT || '64', 10) || 64,
);
const DB_TIMEOUT_MS = Math.max(
  3000,
  Number.parseInt(process.env.DB_TIMEOUT_MS || '12000', 10) || 12000,
);
const DB_MAX_RETRIES = 2;

let activeDbOps = 0;
const dbWaitQueue: Array<() => void> = [];
const DB_MAX_QUEUE = Math.max(
  100,
  Number.parseInt(process.env.DB_MAX_QUEUE || '2000', 10) || 2000,
);
let dbTotalOps = 0;
let dbRetries = 0;
let dbErrors = 0;
let dbEwmaLatencyMs = 0;

// Circuit breaker state for Turso primary
let dbConsecutiveFailures = 0;
let dbCircuitOpenUntil = 0;
const DB_CIRCUIT_THRESHOLD = 12;
const DB_CIRCUIT_RESET_MS = 5000;

// Background batch queue for non-critical writes (audit logs, UTM events)
const bgWriteQueue: TursoStatement[] = [];
let bgFlushTimer: NodeJS.Timeout | null = null;
const BG_BATCH_SIZE = 50;
const BG_FLUSH_MS = 250;

function acquireDbSlot(): Promise<void> {
  if (activeDbOps < DB_MAX_CONCURRENT) {
    activeDbOps += 1;
    return Promise.resolve();
  }
  if (dbWaitQueue.length >= DB_MAX_QUEUE) {
    return Promise.reject(new Error('Database queue saturated; please retry shortly.'));
  }
  return new Promise((resolve) => {
    dbWaitQueue.push(() => {
      activeDbOps += 1;
      resolve();
    });
  });
}

function releaseDbSlot(): void {
  activeDbOps = Math.max(0, activeDbOps - 1);
  const next = dbWaitQueue.shift();
  if (next) next();
}

export function getDbStats(): {
  activeOps: number;
  queuedOps: number;
  maxConcurrent: number;
  totalOps: number;
  retries: number;
  errors: number;
  avgLatencyMs: number;
  circuitOpen: boolean;
  bgQueuedWrites: number;
} {
  return {
    activeOps: activeDbOps,
    queuedOps: dbWaitQueue.length,
    maxConcurrent: DB_MAX_CONCURRENT,
    totalOps: dbTotalOps,
    retries: dbRetries,
    errors: dbErrors,
    avgLatencyMs: Math.round(dbEwmaLatencyMs),
    circuitOpen: Date.now() < dbCircuitOpenUntil,
    bgQueuedWrites: bgWriteQueue.length,
  };
}

function getPipelineEndpoint(preferReadReplica = false): string {
  const url =
    (preferReadReplica && process.env.TURSO_READ_URL) || process.env.TURSO_URL || '';
  if (!url) {
    throw new Error('TURSO_URL must be configured in environment variables.');
  }
  return `${url.replace(/^libsql:\/\//, 'https://').replace(/\/$/, '')}/v2/pipeline`;
}

function getTursoToken(): string {
  const token = process.env.TURSO_TOKEN || '';
  if (!token) {
    throw new Error('TURSO_TOKEN must be configured in environment variables.');
  }
  return token;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export async function dbExecuteRead(
  statements: Array<string | TursoStatement>,
): Promise<TursoResultItem[]> {
  return dbExecuteInternal(statements, true);
}

export async function dbExecute(
  statements: Array<string | TursoStatement>,
): Promise<TursoResultItem[]> {
  return dbExecuteInternal(statements, false);
}

async function dbExecuteInternal(
  statements: Array<string | TursoStatement>,
  preferReadReplica: boolean,
): Promise<TursoResultItem[]> {
  if (Date.now() < dbCircuitOpenUntil) {
    throw new Error('Database circuit breaker open; failing fast.');
  }

  const endpoint = getPipelineEndpoint(preferReadReplica);
  const token = getTursoToken();
  const payload = JSON.stringify({
    requests: [
      ...statements.map((stmt) => ({
        type: 'execute',
        stmt: typeof stmt === 'string' ? { sql: stmt } : stmt,
      })),
      { type: 'close' },
    ],
  });

  await acquireDbSlot();
  const started = performance.now();
  dbTotalOps += 1;

  try {
    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= DB_MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: payload,
          signal: AbortSignal.timeout(DB_TIMEOUT_MS),
        });

        if (!res.ok) {
          const text = await res.text();
          if (attempt < DB_MAX_RETRIES && isRetryableStatus(res.status)) {
            dbRetries += 1;
            const delay = 60 * 2 ** attempt + Math.floor(Math.random() * 60);
            await new Promise((r) => setTimeout(r, delay));
            continue;
          }
          throw new Error(`Turso HTTP ${res.status}: ${text}`);
        }

        const data = (await res.json()) as TursoPipelineResponse;
        const errResult = data.results?.find((r) => r.type === 'error');
        if (errResult?.error?.message) {
          // Turso responded over HTTP; SQL-level errors (e.g. duplicate column, constraint)
          // must NOT trip the infrastructure circuit breaker.
          dbConsecutiveFailures = 0;
          const sqlErr = new Error(errResult.error.message) as Error & { isSqlError?: boolean };
          sqlErr.isSqlError = true;
          throw sqlErr;
        }

        dbConsecutiveFailures = 0;
        const elapsed = performance.now() - started;
        dbEwmaLatencyMs =
          dbEwmaLatencyMs === 0 ? elapsed : dbEwmaLatencyMs * 0.8 + elapsed * 0.2;
        return data.results ?? [];
      } catch (err) {
        lastErr = err;
        const isSqlError = Boolean((err as { isSqlError?: boolean } | null)?.isSqlError);
        const isFetchTransient =
          !isSqlError &&
          (err instanceof TypeError ||
            (err instanceof DOMException && err.name === 'TimeoutError') ||
            (err instanceof Error && /timeout|network|reset|econn|socket/i.test(err.message)));

        if (attempt < DB_MAX_RETRIES && isFetchTransient) {
          dbRetries += 1;
          const delay = 60 * 2 ** attempt + Math.floor(Math.random() * 60);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        if (!isSqlError) {
          dbErrors += 1;
          dbConsecutiveFailures += 1;
          if (dbConsecutiveFailures >= DB_CIRCUIT_THRESHOLD) {
            dbCircuitOpenUntil = Date.now() + DB_CIRCUIT_RESET_MS;
          }
        }
        throw err;
      }
    }
    dbErrors += 1;
    throw lastErr instanceof Error ? lastErr : new Error('Database execution failed');
  } finally {
    releaseDbSlot();
  }
}

export function enqueueBackgroundDbStatement(stmt: TursoStatement): void {
  if (bgWriteQueue.length >= 5000) {
    bgWriteQueue.shift(); // Drop oldest non-critical telemetry if saturated
  }
  bgWriteQueue.push(stmt);
  if (bgWriteQueue.length >= BG_BATCH_SIZE) {
    void flushBackgroundDbQueue();
  } else if (!bgFlushTimer) {
    bgFlushTimer = setTimeout(() => {
      bgFlushTimer = null;
      void flushBackgroundDbQueue();
    }, BG_FLUSH_MS);
    bgFlushTimer.unref();
  }
}

export async function flushBackgroundDbQueue(): Promise<void> {
  if (bgWriteQueue.length === 0) return;
  const batch = bgWriteQueue.splice(0, BG_BATCH_SIZE);
  try {
    await dbExecute(batch);
  } catch {
    // Non-critical background writes should never crash the server
  }
}

export async function ensureSchema(): Promise<void> {
  await dbExecute([
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'OPERATOR',
      mobile_number TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      is_protected INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      dashboard_salt TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS registered_teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id TEXT UNIQUE NOT NULL,
      team_name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      gmail TEXT NOT NULL,
      gender TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      password_hash TEXT NOT NULL DEFAULT '',
      registration_type TEXT NOT NULL DEFAULT 'Student',
      college_name TEXT NOT NULL DEFAULT '',
      course_type TEXT NOT NULL DEFAULT '',
      department_code TEXT NOT NULL DEFAULT '',
      role_designation TEXT NOT NULL DEFAULT '',
      organization_name TEXT NOT NULL DEFAULT '',
      participation_mode TEXT NOT NULL DEFAULT 'Offline',
      team_attendance TEXT NOT NULL DEFAULT 'UNMARKED',
      leader_attendance TEXT NOT NULL DEFAULT 'UNMARKED',
      attendance_updated_at TEXT NOT NULL DEFAULT '',
      attendance_updated_by TEXT NOT NULL DEFAULT '',
      is_shortlisted INTEGER NOT NULL DEFAULT 0,
      shortlisted_at TEXT NOT NULL DEFAULT '',
      shortlisted_by TEXT NOT NULL DEFAULT '',
      shortlist_round TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS team_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      roll_number TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      role_in_team TEXT NOT NULL DEFAULT 'Member',
      attendance TEXT NOT NULL DEFAULT 'UNMARKED',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS project_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      team_id TEXT UNIQUE NOT NULL,
      ps_id TEXT NOT NULL,
      ps_title TEXT NOT NULL DEFAULT '',
      proposed_solution TEXT NOT NULL,
      ift_answers_json TEXT NOT NULL DEFAULT '{}',
      pdf_filename TEXT NOT NULL DEFAULT '',
      pdf_data TEXT NOT NULL DEFAULT '',
      pdf_size INTEGER NOT NULL DEFAULT 0,
      pptx_filename TEXT NOT NULL DEFAULT '',
      pptx_data TEXT NOT NULL DEFAULT '',
      pptx_size INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS problem_statements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ps_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      domain TEXT NOT NULL,
      organization TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      eligibility TEXT NOT NULL DEFAULT '',
      attachment_url TEXT NOT NULL DEFAULT '',
      attachment_name TEXT NOT NULL DEFAULT '',
      release_year INTEGER NOT NULL DEFAULT 2026,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      created_by INTEGER,
      published_by INTEGER,
      published_by_email TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS problem_statement_sequences (
      name TEXT PRIMARY KEY,
      last_seq INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS academic_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      value TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(kind, value)
    )`,
    `CREATE TABLE IF NOT EXISTS official_templates (
      key TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      file_data TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      uploaded_by_email TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      content_json TEXT NOT NULL,
      updated_by_email TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      sender_role TEXT NOT NULL DEFAULT 'Student Participant / Team Leader',
      topic TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS utm_tracking_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nonce TEXT NOT NULL,
      target_page TEXT NOT NULL DEFAULT 'home',
      utm_source TEXT NOT NULL,
      utm_medium TEXT NOT NULL,
      utm_campaign TEXT NOT NULL,
      utm_term TEXT NOT NULL DEFAULT '',
      utm_content TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      ip_hash TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_registered_teams_gmail ON registered_teams(gmail)`,
    `CREATE INDEX IF NOT EXISTS idx_registered_teams_attendance ON registered_teams(team_attendance)`,
    `CREATE INDEX IF NOT EXISTS idx_registered_teams_shortlisted ON registered_teams(is_shortlisted, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_team_members_team_id ON team_members(team_id)`,
    `CREATE INDEX IF NOT EXISTS idx_problem_statements_status ON problem_statements(status, domain, category)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_inquiries_status_created ON inquiries(status, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_utm_events_created_at ON utm_tracking_events(created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_utm_events_nonce ON utm_tracking_events(nonce)`,
    `CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status)`,
    `CREATE TRIGGER IF NOT EXISTS prevent_ps_id_update
     BEFORE UPDATE OF ps_id ON problem_statements
     FOR EACH ROW
     WHEN NEW.ps_id != OLD.ps_id
     BEGIN
       SELECT RAISE(ABORT, 'Problem Statement ID is permanent and immutable.');
     END`,
    {
      sql: `INSERT OR IGNORE INTO problem_statement_sequences (name, last_seq) VALUES (?, 0)`,
      args: [{ type: 'text', value: getPsIdPrefix() }],
    },
    {
      sql: `INSERT OR IGNORE INTO problem_statement_sequences (name, last_seq) VALUES ('TEAM_ID', 0)`,
    },
    {
      sql: `UPDATE problem_statement_sequences
            SET last_seq = MAX(
              last_seq,
              COALESCE(
                (SELECT MAX(CAST(SUBSTR(team_id, 9) AS INTEGER))
                 FROM registered_teams
                 WHERE team_id LIKE 'TCEK-TH-%'),
                0
              )
            )
            WHERE name = 'TEAM_ID'`,
    },
    {
      sql: `UPDATE problem_statement_sequences
            SET last_seq = MAX(
              last_seq,
              COALESCE(
                (SELECT MAX(CAST(SUBSTR(ps_id, ?) AS INTEGER))
                 FROM problem_statements
                 WHERE ps_id LIKE ?),
                0
              )
            )
            WHERE name = ?`,
      args: [
        { type: 'integer', value: String(getPsIdPrefix().length + 1) },
        { type: 'text', value: `${getPsIdPrefix()}%` },
        { type: 'text', value: getPsIdPrefix() },
      ],
    },
    {
      sql: `UPDATE problem_statements
            SET organization = 'Trinity College of Engineering and Technology (Autonomous), Peddapalli.'
            WHERE organization = 'Trinity College of Engineering & Technology'`,
    },
  ]);

  const teamAlterColumns = [
    `ALTER TABLE registered_teams ADD COLUMN password_hash TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN registration_type TEXT NOT NULL DEFAULT 'Student'`,
    `ALTER TABLE registered_teams ADD COLUMN college_name TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN course_type TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN department_code TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN role_designation TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN organization_name TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN participation_mode TEXT NOT NULL DEFAULT 'Offline'`,
    `ALTER TABLE registered_teams ADD COLUMN team_attendance TEXT NOT NULL DEFAULT 'UNMARKED'`,
    `ALTER TABLE registered_teams ADD COLUMN leader_attendance TEXT NOT NULL DEFAULT 'UNMARKED'`,
    `ALTER TABLE registered_teams ADD COLUMN attendance_updated_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN attendance_updated_by TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN is_shortlisted INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE registered_teams ADD COLUMN shortlisted_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN shortlisted_by TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN shortlist_round TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE team_members ADD COLUMN attendance TEXT NOT NULL DEFAULT 'UNMARKED'`,
  ];
  for (const sql of teamAlterColumns) {
    try {
      await dbExecute([sql]);
    } catch {
      // Column already exists
    }
  }

  const psAlterColumns = [
    `ALTER TABLE problem_statements ADD COLUMN release_year INTEGER NOT NULL DEFAULT 2026`,
    `ALTER TABLE problem_statements ADD COLUMN published_by INTEGER`,
    `ALTER TABLE problem_statements ADD COLUMN published_by_email TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE problem_statements ADD COLUMN published_at TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE project_submissions ADD COLUMN pptx_filename TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE project_submissions ADD COLUMN pptx_data TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE project_submissions ADD COLUMN pptx_size INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE project_submissions ADD COLUMN ift_answers_json TEXT NOT NULL DEFAULT '{}'`,
    `ALTER TABLE users ADD COLUMN mobile_number TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE users ADD COLUMN gender TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE users ADD COLUMN department TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE users ADD COLUMN dashboard_salt TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE registered_teams ADD COLUMN dashboard_salt TEXT NOT NULL DEFAULT ''`,
  ];
  for (const sql of psAlterColumns) {
    try {
      await dbExecute([sql]);
    } catch {
      // Column already exists
    }
  }

  const optCountRes = await dbExecute([`SELECT COUNT(*) AS cnt FROM academic_options`]);
  await dbExecute([
    `UPDATE users SET role = 'CO-ORDINATOR' WHERE role = 'ADMIN'`,
    `UPDATE users SET role = 'OPERATOR' WHERE role = 'USER'`,
  ]);

  // Ensure every existing user and registered team has a unique per-user dashboard_salt
  const [missingUserSaltsRes, missingTeamSaltsRes] = await dbExecute([
    `SELECT id FROM users WHERE dashboard_salt = ''`,
    `SELECT id FROM registered_teams WHERE dashboard_salt = ''`,
  ]);
  const saltStatements: TursoStatement[] = [];
  for (const r of mapRows(missingUserSaltsRes)) {
    saltStatements.push({
      sql: `UPDATE users SET dashboard_salt = ? WHERE id = ?`,
      args: [
        { type: 'text', value: crypto.randomBytes(16).toString('hex') },
        { type: 'integer', value: String(r.id) },
      ],
    });
  }
  for (const r of mapRows(missingTeamSaltsRes)) {
    saltStatements.push({
      sql: `UPDATE registered_teams SET dashboard_salt = ? WHERE id = ?`,
      args: [
        { type: 'text', value: crypto.randomBytes(16).toString('hex') },
        { type: 'integer', value: String(r.id) },
      ],
    });
  }
  if (saltStatements.length > 0) {
    await dbExecute(saltStatements);
  }
  const optCount = Number(mapRows(optCountRes[0])[0]?.cnt ?? 0);
  if (optCount === 0) {
    const now = new Date().toISOString();
    const defaultCourses = ['B.Tech', 'Diploma', 'M.Tech', 'MBA'];
    const defaultDepts = ['CSE', 'AIML', 'MECH', 'CS', 'ECE', 'EEE', 'IT', 'CIVIL', 'AIDS', 'CSD', 'Other'];
    await dbExecute([
      ...defaultCourses.map((value) => ({
        sql: `INSERT OR IGNORE INTO academic_options (kind, value, created_at) VALUES ('COURSE', ?, ?)`,
        args: [
          { type: 'text' as const, value },
          { type: 'text' as const, value: now },
        ],
      })),
      ...defaultDepts.map((value) => ({
        sql: `INSERT OR IGNORE INTO academic_options (kind, value, created_at) VALUES ('DEPARTMENT', ?, ?)`,
        args: [
          { type: 'text' as const, value },
          { type: 'text' as const, value: now },
        ],
      })),
    ]);
  }

  const roleCountRes = await dbExecute([
    `SELECT COUNT(*) AS cnt FROM academic_options WHERE kind = 'TEAM_ROLE'`,
  ]);
  const roleCount = Number(mapRows(roleCountRes[0])[0]?.cnt ?? 0);
  if (roleCount === 0) {
    const now = new Date().toISOString();
    const defaultRoles = ['Member', 'Developer', 'UI/UX Designer', 'Hardware Engineer', 'Presenter'];
    await dbExecute(
      defaultRoles.map((value) => ({
        sql: `INSERT OR IGNORE INTO academic_options (kind, value, created_at) VALUES ('TEAM_ROLE', ?, ?)`,
        args: [
          { type: 'text' as const, value },
          { type: 'text' as const, value: now },
        ],
      }))
    );
  }
}

export function getPsIdPrefix(yearInput?: number): string {
  const year = yearInput ?? (Number(process.env.HACKATHON_YEAR) || 2026);
  const shortYear = String(year % 100).padStart(2, '0');
  return `TH2K${shortYear}-PS-`;
}

export function formatProblemStatementId(seq: number, yearInput?: number): string {
  return `${getPsIdPrefix(yearInput)}${String(seq).padStart(3, '0')}`;
}

export async function peekNextProblemStatementId(): Promise<string> {
  const prefix = getPsIdPrefix();
  const res = await dbExecute([
    {
      sql: `SELECT last_seq FROM problem_statement_sequences WHERE name = ?`,
      args: [{ type: 'text', value: prefix }],
    },
  ]);
  const rows = mapRows(res[0]);
  const lastSeq = Number(rows[0]?.last_seq ?? 0);
  return formatProblemStatementId(lastSeq + 1);
}

export async function allocateNextProblemStatementId(): Promise<string> {
  const ids = await allocateProblemStatementIdBatch(1);
  return ids[0];
}

export async function allocateProblemStatementIdBatch(count: number): Promise<string[]> {
  if (count <= 0) return [];
  const prefix = getPsIdPrefix();
  const res = await dbExecute([
    {
      sql: `UPDATE problem_statement_sequences
            SET last_seq = last_seq + ?
            WHERE name = ?
            RETURNING last_seq`,
      args: [
        { type: 'integer', value: String(count) },
        { type: 'text', value: prefix },
      ],
    },
  ]);
  const rows = mapRows(res[0]);
  const endSeq = Number(rows[0]?.last_seq ?? count);
  const startSeq = endSeq - count + 1;
  return Array.from({ length: count }, (_, idx) => formatProblemStatementId(startSeq + idx));
}

export async function allocateNextTeamId(): Promise<string> {
  const res = await dbExecute([
    `UPDATE problem_statement_sequences
     SET last_seq = last_seq + 1
     WHERE name = 'TEAM_ID'
     RETURNING last_seq`,
  ]);
  const rows = mapRows(res[0]);
  const seq = Number(rows[0]?.last_seq ?? 1);
  return `TCEK-TH-${String(seq).padStart(4, '0')}`;
}

export interface AuditLogInput {
  actorId?: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  target?: string;
  details?: string;
}

export async function recordAuditLog({
  actorId = null,
  actorEmail,
  actorRole,
  action,
  target = '',
  details = '',
}: AuditLogInput): Promise<void> {
  const now = new Date().toISOString();
  await dbExecute([
    {
      sql: `INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, target, details, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        actorId === null ? { type: 'null' } : { type: 'integer', value: String(actorId) },
        { type: 'text', value: actorEmail },
        { type: 'text', value: actorRole },
        { type: 'text', value: action },
        { type: 'text', value: target },
        { type: 'text', value: details },
        { type: 'text', value: now },
      ],
    },
  ]);
}

export function mapRows(resultObj?: TursoResultItem): DbRow[] {
  const cols = resultObj?.response?.result?.cols?.map((c) => c.name) ?? [];
  const rows = resultObj?.response?.result?.rows ?? [];
  return rows.map((row) => {
    const record: DbRow = {};
    cols.forEach((col, i) => {
      const cell = row[i];
      record[col] = cell?.type === 'null' ? null : (cell?.value ?? null);
    });
    return record;
  });
}
