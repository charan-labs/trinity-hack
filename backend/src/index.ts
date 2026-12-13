import crypto from 'node:crypto';
import http, { IncomingMessage, ServerResponse } from 'node:http';
import {
  allocateNextProblemStatementId,
  allocateProblemStatementIdBatch,
  allocateNextTeamId,
  dbExecute,
  ensureSchema,
  mapRows,
  peekNextProblemStatementId,
  recordAuditLog,
} from './db.js';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from './auth.js';
import { convertPptxToPdfIfAvailable, editPptxPlaceholders } from './pptxEditor.js';
import { seedProtectedDeveloper } from './seed.js';
import {
  RATE_LIMIT_CONFIG,
  HttpError,
  checkAuthBackoff,
  checkRateLimit,
  clearAuthFailures,
  getClientIp,
  optionalMobile,
  optionalString,
  recordAuthFailure,
  requireEmail,
  requireMobile,
  requirePassword,
  requireString,
  sanitizeDownloadFilename,
  validateUploadedFile,
} from './security.js';

const PORT = Number(process.env.PORT || 4000);
const ALLOWED_ADMIN_ROLES = new Set(['CO-ORDINATOR', 'SPOC', 'OPERATOR']);
function isAdminOrDev(role: string): boolean {
  return role === 'DEVELOPER' || role === 'CO-ORDINATOR' || role === 'ADMIN';
}
function canViewPortalData(role: string): boolean {
  return isAdminOrDev(role) || role === 'SPOC' || role === 'OPERATOR';
}
function canViewCoordinators(role: string): boolean {
  return isAdminOrDev(role) || role === 'SPOC';
}
const ALLOWED_PS_CATEGORIES = new Set(['Software', 'Hardware', 'Interdisciplinary']);
const ALLOWED_PS_STATUSES = new Set(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
const PS_SORT_COLUMNS: Record<string, string> = {
  psId: 'ps_id',
  title: 'title',
  domain: 'domain',
  organization: 'organization',
  category: 'category',
  status: 'status',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
};

interface ProblemStatementPayload {
  title: string;
  description: string;
  domain: string;
  organization: string;
  category: string;
  eligibility: string;
  attachmentUrl: string;
  attachmentName: string;
  status: 'DRAFT' | 'PUBLISHED';
}

function validateProblemStatementInput(
  body: Record<string, unknown>
): { data?: ProblemStatementPayload; error?: string } {
  const title = String(body.title ?? '').replace(/\s+/g, ' ').trim();
  const description = String(body.description ?? '').trim();
  const domain = String(body.domain ?? '').replace(/\s+/g, ' ').trim();
  const organization = String(body.organization ?? '').replace(/\s+/g, ' ').trim();
  const category = String(body.category ?? '').trim();
  const eligibility = String(body.eligibility ?? '').trim();
  const attachmentUrl = String(body.attachmentUrl ?? '').trim();
  const attachmentName = String(body.attachmentName ?? '').trim();
  const rawStatus = String(body.status ?? 'DRAFT').trim().toUpperCase();

  if (title.length < 3 || title.length > 500) {
    return { error: 'Problem Statement Title must be between 3 and 500 characters.' };
  }
  if (description.length < 3 || description.length > 15000) {
    return { error: 'Description must be between 3 and 15000 characters.' };
  }
  if (domain.length < 2 || domain.length > 100) {
    return { error: 'Domain / Theme must be between 2 and 100 characters.' };
  }
  if (organization.length < 2 || organization.length > 150) {
    return { error: 'Organized By must be between 2 and 150 characters.' };
  }
  if (!ALLOWED_PS_CATEGORIES.has(category)) {
    return { error: 'Category must be Software, Hardware, or Interdisciplinary.' };
  }
  if (eligibility.length > 300) {
    return { error: 'Eligibility must be 300 characters or fewer.' };
  }
  if (attachmentUrl.length > 500) {
    return { error: 'Attachment URL must be 500 characters or fewer.' };
  }
  if (
    attachmentUrl &&
    !/^(https?:\/\/|\/)/i.test(attachmentUrl)
  ) {
    return { error: 'Attachment URL must start with https://, http://, or /.' };
  }
  if (attachmentName.length > 150) {
    return { error: 'Attachment label must be 150 characters or fewer.' };
  }
  if (!ALLOWED_PS_STATUSES.has(rawStatus)) {
    return { error: 'Status must be DRAFT or PUBLISHED.' };
  }

  return {
    data: {
      title,
      description,
      domain,
      organization,
      category,
      eligibility,
      attachmentUrl,
      attachmentName,
      status: rawStatus as 'DRAFT' | 'PUBLISHED',
    },
  };
}

function dedupeCaseInsensitive(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result.sort((a, b) => a.localeCompare(b));
}

async function resolveCanonicalPsField(
  column: 'domain' | 'organization',
  value: string
): Promise<string> {
  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const res = await dbExecute([
    {
      sql: `SELECT ${column} AS val FROM problem_statements WHERE LOWER(${column}) = LOWER(?) LIMIT 1`,
      args: [{ type: 'text', value: cleaned }],
    },
  ]);
  const existing = mapRows(res[0])[0]?.val;
  return existing ? String(existing) : cleaned;
}

function mapProblemStatementRow(r: Record<string, string | number | null>) {
  return {
    id: Number(r.id),
    psId: String(r.ps_id),
    title: String(r.title),
    description: String(r.description),
    domain: String(r.domain),
    organization: String(r.organization ?? ''),
    category: String(r.category),
    eligibility: String(r.eligibility ?? ''),
    attachmentUrl: String(r.attachment_url ?? ''),
    attachmentName: String(r.attachment_name ?? ''),
    releaseYear: Number(r.release_year ?? 2026),
    status: String(r.status) as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED',
    publishedByEmail: String(r.published_by_email ?? ''),
    publishedAt: String(r.published_at ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

interface AuthenticatedUser {
  id: number;
  name: string;
  email: string;
  role: string;
  isProtected: boolean;
  status: string;
  createdAt: string;
  teamId?: string;
  teamName?: string;
}

function sendJson(
  res: ServerResponse,
  status: number,
  data: unknown,
  extraHeaders: Record<string, string> = {}
): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

const MAX_REQUEST_BYTES = 25 * 1024 * 1024; // 25 MB (accommodates 15 MB base64 uploads)

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.byteLength;
    if (totalBytes > MAX_REQUEST_BYTES) {
      throw new HttpError(413, 'Request payload exceeds maximum allowed size.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError(400, 'Request body must be a JSON object.');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'Invalid JSON request body.');
  }
}

async function authenticateRequest(req: IncomingMessage): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const claims = verifySessionToken(token);
  if (!claims) return null;

  if (claims.role === 'TEAM_LEADER' && claims.sub) {
    const teamRes = await dbExecute([
      {
        sql: 'SELECT id, team_id, team_name, full_name, gmail, created_at FROM registered_teams WHERE id = ?',
        args: [{ type: 'integer', value: String(claims.sub) }],
      },
    ]);
    const team = mapRows(teamRes[0])[0];
    if (!team) return null;
    return {
      id: Number(team.id),
      name: String(team.full_name),
      email: String(team.gmail),
      role: 'TEAM_LEADER',
      isProtected: false,
      status: 'ACTIVE',
      createdAt: String(team.created_at),
      teamId: String(team.team_id),
      teamName: String(team.team_name),
    };
  }

  if (!claims.sub) return null;

  const userRes = await dbExecute([
    {
      sql: 'SELECT id, name, email, role, is_protected, status, created_at FROM users WHERE id = ?',
      args: [{ type: 'integer', value: String(claims.sub) }],
    },
  ]);
  const user = mapRows(userRes[0])[0];
  if (!user || user.status !== 'ACTIVE') return null;

  return {
    id: Number(user.id),
    name: String(user.name),
    email: String(user.email),
    role: String(user.role),
    isProtected: Number(user.is_protected) === 1,
    status: String(user.status),
    createdAt: String(user.created_at),
  };
}

const server = http.createServer(async (req: IncomingMessage, res: ServerResponse) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;
  const clientIp = getClientIp(req);

  try {
    // Support UptimeRobot / Render health checks (both GET and HEAD) without rate-limit interference
    if (
      (req.method === 'GET' || req.method === 'HEAD') &&
      (pathname === '/api/health' || pathname === '/')
    ) {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ ok: true, status: 'UP' }));
      return;
    }

    // Tiered configurable rate limiting
    const isAuthRoute =
      pathname === '/api/auth/login' ||
      pathname === '/api/auth/team-login' ||
      pathname === '/api/public/register';
    const isPublicRoute = pathname.startsWith('/api/public/');
    const rateResult = isAuthRoute
      ? checkRateLimit(`auth:${clientIp}`, RATE_LIMIT_CONFIG.authIpMax, RATE_LIMIT_CONFIG.authWindowMs)
      : isPublicRoute
      ? checkRateLimit(`pub:${clientIp}`, RATE_LIMIT_CONFIG.publicMax, RATE_LIMIT_CONFIG.publicWindowMs)
      : checkRateLimit(`authed:${clientIp}`, RATE_LIMIT_CONFIG.authedMax, RATE_LIMIT_CONFIG.authedWindowMs);

    if (!rateResult.allowed) {
      sendJson(
        res,
        429,
        { error: `Too many requests. Please try again in ${rateResult.retryAfterSec} seconds.` },
        {
          'Retry-After': String(rateResult.retryAfterSec),
          'X-RateLimit-Limit': String(rateResult.limit),
          'X-RateLimit-Remaining': '0',
        }
      );
      return;
    }

    if (req.method === 'GET' && pathname === '/api/teams') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in to view registered teams.' });
        return;
      }

      if (actor.role === 'TEAM_LEADER' && actor.teamId) {
        const results = await dbExecute([
          {
            sql: `SELECT rt.id, rt.team_id, rt.team_name, rt.full_name, rt.gmail, rt.gender, rt.mobile_number,
                         rt.registration_type, rt.college_name, rt.course_type, rt.department_code,
                         rt.role_designation, rt.organization_name, rt.participation_mode,
                         rt.team_attendance, rt.leader_attendance, rt.attendance_updated_at, rt.attendance_updated_by,
                         rt.is_shortlisted, rt.shortlisted_at, rt.shortlisted_by, rt.shortlist_round,
                         COALESCE((SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = rt.team_id), 0) AS member_count,
                         COALESCE((SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = rt.team_id AND tm.attendance = 'PRESENT'), 0) AS member_present_count,
                         COALESCE((SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = rt.team_id AND tm.attendance = 'ABSENT'), 0) AS member_absent_count,
                         rt.created_at
                  FROM registered_teams rt WHERE rt.team_id = ?`,
            args: [{ type: 'text', value: actor.teamId }],
          },
        ]);
        const teams = mapRows(results[0]).map((r) => ({
          id: Number(r.id),
          teamId: String(r.team_id),
          teamName: String(r.team_name),
          fullName: String(r.full_name),
          gmail: String(r.gmail),
          gender: String(r.gender),
          mobileNumber: String(r.mobile_number),
          registrationType: String(r.registration_type || 'Student'),
          collegeName: String(r.college_name ?? ''),
          courseType: String(r.course_type ?? ''),
          departmentCode: String(r.department_code ?? ''),
          roleDesignation: String(r.role_designation ?? ''),
          organizationName: String(r.organization_name ?? ''),
          participationMode: String(r.participation_mode || 'Offline'),
          teamAttendance: String(r.team_attendance || 'UNMARKED'),
          leaderAttendance: String(r.leader_attendance || 'UNMARKED'),
          attendanceUpdatedAt: String(r.attendance_updated_at ?? ''),
          attendanceUpdatedBy: String(r.attendance_updated_by ?? ''),
          isShortlisted: Boolean(Number(r.is_shortlisted ?? 0)),
          shortlistedAt: String(r.shortlisted_at ?? ''),
          shortlistedBy: String(r.shortlisted_by ?? ''),
          shortlistRound: String(r.shortlist_round ?? ''),
          memberCount: Number(r.member_count ?? 0),
          memberPresentCount: Number(r.member_present_count ?? 0),
          memberAbsentCount: Number(r.member_absent_count ?? 0),
          createdAt: String(r.created_at),
        }));
        sendJson(res, 200, { teams });
        return;
      }

      if (!canViewPortalData(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }
      const results = await dbExecute([
        `SELECT rt.id, rt.team_id, rt.team_name, rt.full_name, rt.gmail, rt.gender, rt.mobile_number,
                rt.registration_type, rt.college_name, rt.course_type, rt.department_code,
                rt.role_designation, rt.organization_name, rt.participation_mode,
                rt.team_attendance, rt.leader_attendance, rt.attendance_updated_at, rt.attendance_updated_by,
                rt.is_shortlisted, rt.shortlisted_at, rt.shortlisted_by, rt.shortlist_round,
                COALESCE((SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = rt.team_id), 0) AS member_count,
                COALESCE((SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = rt.team_id AND tm.attendance = 'PRESENT'), 0) AS member_present_count,
                COALESCE((SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = rt.team_id AND tm.attendance = 'ABSENT'), 0) AS member_absent_count,
                rt.created_at
         FROM registered_teams rt ORDER BY rt.id DESC`,
      ]);
      const teams = mapRows(results[0]).map((r) => ({
        id: Number(r.id),
        teamId: String(r.team_id),
        teamName: String(r.team_name),
        fullName: String(r.full_name),
        gmail: String(r.gmail),
        gender: String(r.gender),
        mobileNumber: String(r.mobile_number),
        registrationType: String(r.registration_type || 'Student'),
        collegeName: String(r.college_name ?? ''),
        courseType: String(r.course_type ?? ''),
        departmentCode: String(r.department_code ?? ''),
        roleDesignation: String(r.role_designation ?? ''),
        organizationName: String(r.organization_name ?? ''),
        participationMode: String(r.participation_mode || 'Offline'),
        teamAttendance: String(r.team_attendance || 'UNMARKED'),
        leaderAttendance: String(r.leader_attendance || 'UNMARKED'),
        attendanceUpdatedAt: String(r.attendance_updated_at ?? ''),
        attendanceUpdatedBy: String(r.attendance_updated_by ?? ''),
        isShortlisted: Boolean(Number(r.is_shortlisted ?? 0)),
        shortlistedAt: String(r.shortlisted_at ?? ''),
        shortlistedBy: String(r.shortlisted_by ?? ''),
        shortlistRound: String(r.shortlist_round ?? ''),
        memberCount: Number(r.member_count ?? 0),
        memberPresentCount: Number(r.member_present_count ?? 0),
        memberAbsentCount: Number(r.member_absent_count ?? 0),
        createdAt: String(r.created_at),
      }));
      sendJson(res, 200, { teams });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/teams/attendance/export') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in to export attendance.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Only admins or coordinators can export attendance.' });
        return;
      }

      const [teamsRes, membersRes] = await dbExecute([
        `SELECT team_id, team_name, full_name, gmail, participation_mode, team_attendance, leader_attendance
         FROM registered_teams ORDER BY id ASC`,
        `SELECT team_id, full_name, email, role_in_team, attendance
         FROM team_members ORDER BY team_id ASC, id ASC`,
      ]);

      const formatAtt = (raw: unknown): 'Present' | 'Absent' | 'Unmarked' => {
        const s = String(raw || 'UNMARKED').toUpperCase();
        if (s === 'PRESENT') return 'Present';
        if (s === 'ABSENT') return 'Absent';
        return 'Unmarked';
      };

      const membersByTeam = new Map<string, Array<Record<string, string | number | null>>>();
      for (const m of mapRows(membersRes)) {
        const tid = String(m.team_id);
        const list = membersByTeam.get(tid) || [];
        list.push(m);
        membersByTeam.set(tid, list);
      }

      const rows: Array<{
        teamId: string;
        individualName: string;
        individualGmail: string;
        mode: string;
        individualAttendanceStatus: 'Present' | 'Absent' | 'Unmarked';
      }> = [];

      for (const t of mapRows(teamsRes)) {
        const tid = String(t.team_id);
        const mode = String(t.participation_mode || 'Offline');
        rows.push({
          teamId: tid,
          individualName: String(t.full_name || ''),
          individualGmail: String(t.gmail || ''),
          mode,
          individualAttendanceStatus: formatAtt(t.leader_attendance),
        });

        for (const m of membersByTeam.get(tid) || []) {
          rows.push({
            teamId: tid,
            individualName: String(m.full_name || ''),
            individualGmail: String(m.email || ''),
            mode,
            individualAttendanceStatus: formatAtt(m.attendance),
          });
        }
      }

      sendJson(res, 200, { rows });
      return;
    }

    // Admin / Developer / SPOC: Shortlist or un-shortlist teams for next round
    if (
      (req.method === 'PATCH' || req.method === 'POST') &&
      pathname === '/api/teams/shortlist'
    ) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Only organizers can shortlist teams.' });
        return;
      }

      const body = await readBody(req);
      const rawIds = Array.isArray(body.teamIds) ? body.teamIds : [];
      const teamIds = Array.from(
        new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
      );
      if (teamIds.length === 0) {
        sendJson(res, 400, { error: 'Please select at least one team.' });
        return;
      }

      const shortlisted = Boolean(body.shortlisted);
      const placeholders = teamIds.map(() => '?').join(', ');

      if (shortlisted) {
        const checkRes = await dbExecute([
          {
            sql: `SELECT team_id, team_attendance FROM registered_teams WHERE team_id IN (${placeholders})`,
            args: teamIds.map((tid) => ({ type: 'text' as const, value: tid })),
          },
        ]);
        const ineligible = mapRows(checkRes[0]).filter(
          (r) => String(r.team_attendance || 'UNMARKED').toUpperCase() !== 'PRESENT'
        );
        if (ineligible.length > 0) {
          sendJson(res, 400, {
            error: `Only teams marked as Team Present are eligible to be shortlisted (${ineligible
              .map((r) => String(r.team_id))
              .join(', ')}).`,
          });
          return;
        }
      }

      const round = shortlisted
        ? String(body.round || 'Next Round').trim().slice(0, 60) || 'Next Round'
        : '';
      const now = shortlisted ? new Date().toISOString() : '';
      const updatedBy = shortlisted ? actor.email : '';

      await dbExecute([
        {
          sql: `UPDATE registered_teams
                SET is_shortlisted = ?,
                    shortlisted_at = ?,
                    shortlisted_by = ?,
                    shortlist_round = ?
                WHERE team_id IN (${placeholders})`,
          args: [
            { type: 'integer', value: shortlisted ? '1' : '0' },
            { type: 'text', value: now },
            { type: 'text', value: updatedBy },
            { type: 'text', value: round },
            ...teamIds.map((tid) => ({ type: 'text' as const, value: tid })),
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: shortlisted ? 'SHORTLIST_TEAMS' : 'UNSHORTLIST_TEAMS',
        target: teamIds.join(', '),
        details: shortlisted
          ? `Shortlisted ${teamIds.length} team(s) for ${round}.`
          : `Removed ${teamIds.length} team(s) from shortlist.`,
      });

      sendJson(res, 200, {
        ok: true,
        updatedCount: teamIds.length,
        shortlisted,
        round,
        shortlistedAt: now,
        shortlistedBy: updatedBy,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/teams') {
      const regStateRes = await dbExecute([
        {
          sql: `SELECT content_json FROM site_content WHERE key = 'REGISTRATION_SETTINGS'`,
        },
      ]);
      const regStateRow = mapRows(regStateRes[0])[0];
      if (regStateRow?.content_json) {
        try {
          const parsed = JSON.parse(String(regStateRow.content_json)) as {
            status?: string;
            note?: string;
          };
          const status = String(parsed.status || 'OPEN').toUpperCase();
          const note = String(parsed.note || '').trim();
          if (status === 'UPCOMING') {
            sendJson(res, 403, {
              error:
                note ||
                'Team registration is opening soon. Please check back once registration opens.',
            });
            return;
          }
          if (status === 'CLOSED') {
            sendJson(res, 403, {
              error: note || 'Team registration is currently closed.',
            });
            return;
          }
        } catch {
          // Ignore malformed JSON and fall back to OPEN
        }
      }

      const body = await readBody(req);
      const teamName = String(body.teamName || '').trim();
      const fullName = requireString(body.fullName, 'Full Name', { min: 2, max: 120 });
      const gmail = requireEmail(body.gmail, 'Gmail');
      const gender = optionalString(body.gender, 'Gender', { max: 30 });
      const mobileNumber = requireMobile(body.mobileNumber, 'Mobile number');
      const password = String(body.password || '');
      const registrationType = String(body.registrationType || 'Student').trim() === 'Other' ? 'Other' : 'Student';
      const participationMode = String(body.participationMode || 'Offline').trim() === 'Online' ? 'Online' : 'Offline';
      const collegeName = registrationType === 'Student' ? String(body.collegeName || '').trim() : '';
      const courseType = registrationType === 'Student' ? String(body.courseType || '').trim() : '';
      const departmentCode = registrationType === 'Student' ? String(body.departmentCode || '').trim() : '';
      const roleDesignation = registrationType === 'Other' ? String(body.roleDesignation || '').trim() : '';
      const organizationName = registrationType === 'Other' ? String(body.organizationName || '').trim() : '';

      if (
        !teamName ||
        !fullName ||
        !/^[^\s@]+@gmail\.com$/i.test(gmail) ||
        !/^\d{10}$/.test(mobileNumber) ||
        password.length < 6
      ) {
        sendJson(res, 400, {
          error: 'Invalid registration details. Password must be at least 6 characters.',
        });
        return;
      }

      if (registrationType === 'Student') {
        if (collegeName.length < 2 || !courseType || departmentCode.length < 2) {
          sendJson(res, 400, {
            error: 'Please enter College Name, Course Type, and Department Code.',
          });
          return;
        }
      } else {
        if (roleDesignation.length < 2 || organizationName.length < 2) {
          sendJson(res, 400, {
            error: 'Please enter both Role / Designation and Organization / Institution Name.',
          });
          return;
        }
      }

      const existingTeam = await dbExecute([
        {
          sql: 'SELECT id FROM registered_teams WHERE lower(gmail) = ?',
          args: [{ type: 'text', value: gmail }],
        },
      ]);
      if (mapRows(existingTeam[0]).length > 0) {
        sendJson(res, 409, { error: 'A team is already registered with this Gmail address.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const now = new Date().toISOString();
      let teamId = '';
      for (let attempt = 0; attempt < 5; attempt += 1) {
        teamId = await allocateNextTeamId();
        try {
          await dbExecute([
            {
              sql: `INSERT INTO registered_teams (
                      team_id, team_name, full_name, gmail, gender, mobile_number, password_hash,
                      registration_type, college_name, course_type, department_code,
                      role_designation, organization_name, participation_mode, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              args: [
                { type: 'text', value: teamId },
                { type: 'text', value: teamName },
                { type: 'text', value: fullName },
                { type: 'text', value: gmail },
                { type: 'text', value: gender || 'Other' },
                { type: 'text', value: mobileNumber },
                { type: 'text', value: passwordHash },
                { type: 'text', value: registrationType },
                { type: 'text', value: collegeName },
                { type: 'text', value: courseType },
                { type: 'text', value: departmentCode },
                { type: 'text', value: roleDesignation },
                { type: 'text', value: organizationName },
                { type: 'text', value: participationMode },
                { type: 'text', value: now },
              ],
            },
          ]);
          break;
        } catch (insertErr) {
          const msg = insertErr instanceof Error ? insertErr.message : '';
          if (!msg.toLowerCase().includes('unique') || attempt === 4) {
            throw insertErr;
          }
        }
      }

      sendJson(res, 201, { teamId });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/team-login') {
      const body = await readBody(req);
      const gmail = requireEmail(body.gmail, 'Registered Gmail');
      const password = requireString(body.password, 'Password', { min: 1, max: 128 });

      const backoff = checkAuthBackoff(clientIp, gmail);
      if (!backoff.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many failed login attempts. Please wait ${backoff.retryAfterSec} seconds.` },
          { 'Retry-After': String(backoff.retryAfterSec) }
        );
        return;
      }

      const teamRes = await dbExecute([
        {
          sql: 'SELECT id, team_id, team_name, full_name, gmail, password_hash FROM registered_teams WHERE lower(gmail) = ?',
          args: [{ type: 'text', value: gmail }],
        },
      ]);
      const team = mapRows(teamRes[0])[0];

      if (!team || !team.password_hash || !verifyPassword(password, String(team.password_hash))) {
        recordAuthFailure(clientIp, gmail);
        await recordAuditLog({
          actorEmail: gmail,
          actorRole: 'ANONYMOUS',
          action: 'TEAM_LOGIN_FAILED',
          target: gmail,
          details: 'Invalid registered Gmail or password.',
        });
        sendJson(res, 401, { error: 'Invalid registered Gmail or password.' });
        return;
      }

      clearAuthFailures(clientIp, gmail);

      const token = signSessionToken({
        sub: Number(team.id),
        email: String(team.gmail),
        role: 'TEAM_LEADER',
      });

      await recordAuditLog({
        actorId: Number(team.id),
        actorEmail: String(team.gmail),
        actorRole: 'TEAM_LEADER',
        action: 'TEAM_LOGIN_SUCCESS',
        target: String(team.team_id),
        details: `Team Leader signed in for ${team.team_name}.`,
      });

      sendJson(res, 200, {
        token,
        user: {
          id: Number(team.id),
          name: String(team.full_name),
          email: String(team.gmail),
          role: 'TEAM_LEADER',
          isProtected: false,
          teamId: String(team.team_id),
          teamName: String(team.team_name),
        },
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);
      const email = requireEmail(body.email, 'Email');
      const password = requireString(body.password, 'Password', { min: 1, max: 128 });

      const backoff = checkAuthBackoff(clientIp, email);
      if (!backoff.allowed) {
        sendJson(
          res,
          429,
          { error: `Too many failed login attempts. Please wait ${backoff.retryAfterSec} seconds.` },
          { 'Retry-After': String(backoff.retryAfterSec) }
        );
        return;
      }

      const userRes = await dbExecute([
        {
          sql: 'SELECT id, name, email, password_hash, role, is_protected, status FROM users WHERE lower(email) = ?',
          args: [{ type: 'text', value: email }],
        },
      ]);
      const user = mapRows(userRes[0])[0];

      if (!user || !verifyPassword(password, String(user.password_hash))) {
        recordAuthFailure(clientIp, email);
        await recordAuditLog({
          actorEmail: email,
          actorRole: 'ANONYMOUS',
          action: 'LOGIN_FAILED',
          target: email,
          details: 'Invalid email or password.',
        });
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return;
      }

      clearAuthFailures(clientIp, email);

      if (user.status !== 'ACTIVE') {
        sendJson(res, 403, { error: 'Account is disabled.' });
        return;
      }

      const token = signSessionToken({
        sub: Number(user.id),
        email: String(user.email),
        role: String(user.role),
      });

      await recordAuditLog({
        actorId: Number(user.id),
        actorEmail: String(user.email),
        actorRole: String(user.role),
        action: 'LOGIN_SUCCESS',
        target: String(user.email),
        details: 'Authenticated via backend RBAC.',
      });

      sendJson(res, 200, {
        token,
        user: {
          id: Number(user.id),
          name: String(user.name),
          email: String(user.email),
          role: String(user.role),
          isProtected: Number(user.is_protected) === 1,
        },
      });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const user = await authenticateRequest(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return;
      }
      sendJson(res, 200, { user });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/change-password') {
      const user = await authenticateRequest(req);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return;
      }
      const body = await readBody(req);
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');

      if (newPassword.length < 8) {
        sendJson(res, 400, { error: 'New password must be at least 8 characters.' });
        return;
      }

      const dbRes = await dbExecute([
        {
          sql: 'SELECT password_hash FROM users WHERE id = ?',
          args: [{ type: 'integer', value: String(user.id) }],
        },
      ]);
      const row = mapRows(dbRes[0])[0];
      if (!row || !verifyPassword(currentPassword, String(row.password_hash))) {
        sendJson(res, 401, { error: 'Current password is incorrect.' });
        return;
      }

      const newHash = hashPassword(newPassword);
      await dbExecute([
        {
          sql: 'UPDATE users SET password_hash = ? WHERE id = ?',
          args: [
            { type: 'text', value: newHash },
            { type: 'integer', value: String(user.id) },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'PASSWORD_CHANGED',
        target: user.email,
        details: 'Account password rotated securely.',
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/teams/')) {
      const actor = await authenticateRequest(req);
      if (!actor || !isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Co-ordinator or Developer access required.' });
        return;
      }
      const teamId = decodeURIComponent(pathname.replace('/api/teams/', ''));
      await dbExecute([
        {
          sql: 'DELETE FROM registered_teams WHERE team_id = ?',
          args: [{ type: 'text', value: teamId }],
        },
      ]);
      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'DELETE_TEAM',
        target: teamId,
        details: `Deleted registered team ${teamId}.`,
      });
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/admin/users') {
      const actor = await authenticateRequest(req);
      if (!actor || !canViewCoordinators(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden' });
        return;
      }
      const resUsers = await dbExecute([
        'SELECT id, name, email, role, mobile_number, gender, department, is_protected, status, created_at FROM users ORDER BY id ASC',
      ]);
      const users = mapRows(resUsers[0]).map((u) => ({
        id: Number(u.id),
        name: String(u.name),
        email: String(u.email),
        role: String(u.role),
        mobileNumber: String(u.mobile_number ?? ''),
        gender: String(u.gender ?? ''),
        department: String(u.department ?? ''),
        isProtected: Number(u.is_protected) === 1,
        status: String(u.status),
        createdAt: String(u.created_at),
      }));
      sendJson(res, 200, { users });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/admin/users') {
      const actor = await authenticateRequest(req);
      if (!actor || !isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Co-ordinator or Developer access required.' });
        return;
      }

      const body = await readBody(req);
      const name = requireString(body.name, 'Full Name', { min: 2, max: 120 });
      const email = requireEmail(body.email, 'Email');
      const password = requirePassword(body.password, 'Password');
      const requestedRole = requireString(body.role ?? 'CO-ORDINATOR', 'Role', { min: 2, max: 30 }).toUpperCase();
      const role = actor.role === 'DEVELOPER' ? requestedRole : 'CO-ORDINATOR';
      const mobileNumber = optionalMobile(body.mobileNumber, 'Mobile number');
      const gender = optionalString(body.gender, 'Gender', { max: 30 });
      const department = optionalString(body.department, 'Department / Designation', { max: 120 });

      if (!ALLOWED_ADMIN_ROLES.has(role)) {
        sendJson(res, 400, { error: 'Role must be CO-ORDINATOR, SPOC, or OPERATOR.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const now = new Date().toISOString();

      await dbExecute([
        {
          sql: `INSERT INTO users (name, email, password_hash, role, mobile_number, gender, department, is_protected, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'ACTIVE', ?)`,
          args: [
            { type: 'text', value: name },
            { type: 'text', value: email },
            { type: 'text', value: passwordHash },
            { type: 'text', value: role },
            { type: 'text', value: mobileNumber },
            { type: 'text', value: gender },
            { type: 'text', value: department },
            { type: 'text', value: now },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CREATE_USER',
        target: email,
        details: `Created user with role ${role}.`,
      });

      sendJson(res, 201, { ok: true });
      return;
    }

    if (req.method === 'PATCH' && /^\/api\/admin\/users\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor || !isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Co-ordinator or Developer access required.' });
        return;
      }

      const targetId = Number(pathname.split('/')[4]);
      const targetRes = await dbExecute([
        {
          sql: 'SELECT id, email, role, is_protected FROM users WHERE id = ?',
          args: [{ type: 'integer', value: String(targetId) }],
        },
      ]);
      const target = mapRows(targetRes[0])[0];
      if (!target) {
        sendJson(res, 404, { error: 'User not found.' });
        return;
      }

      if (Number(target.is_protected) === 1) {
        await recordAuditLog({
          actorId: actor.id,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'BLOCKED_PROTECTED_USER_UPDATE',
          target: String(target.email),
          details: 'Blocked attempt to modify protected DEVELOPER account.',
        });
        sendJson(res, 403, {
          error: 'Protected DEVELOPER account cannot be modified.',
        });
        return;
      }

      const body = await readBody(req);
      const name = requireString(body.name, 'Full Name', { min: 2, max: 120 });
      const email = requireEmail(body.email, 'Email');
      const password =
        body.password !== undefined && body.password !== null && body.password !== ''
          ? requirePassword(body.password, 'New Password')
          : '';
      const requestedRole = requireString(body.role ?? target.role ?? 'CO-ORDINATOR', 'Role', {
        min: 2,
        max: 30,
      }).toUpperCase();
      if (actor.role !== 'DEVELOPER' && requestedRole !== String(target.role).toUpperCase()) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER can modify user roles.' });
        return;
      }
      const role = actor.role === 'DEVELOPER' ? requestedRole : String(target.role).toUpperCase();
      const mobileNumber = optionalMobile(body.mobileNumber, 'Mobile number');
      const gender = optionalString(body.gender, 'Gender', { max: 30 });
      const department = optionalString(body.department, 'Department / Designation', { max: 120 });

      if (!ALLOWED_ADMIN_ROLES.has(role)) {
        sendJson(res, 400, { error: 'Role must be CO-ORDINATOR, SPOC, or OPERATOR.' });
        return;
      }

      const dupRes = await dbExecute([
        {
          sql: 'SELECT id FROM users WHERE LOWER(email) = ? AND id != ?',
          args: [
            { type: 'text', value: email },
            { type: 'integer', value: String(targetId) },
          ],
        },
      ]);
      if (mapRows(dupRes[0]).length > 0) {
        sendJson(res, 409, { error: 'Another account already uses this email.' });
        return;
      }

      if (password) {
        const passwordHash = hashPassword(password);
        await dbExecute([
          {
            sql: `UPDATE users
                  SET name = ?, email = ?, password_hash = ?, role = ?, mobile_number = ?, gender = ?, department = ?
                  WHERE id = ?`,
            args: [
              { type: 'text', value: name },
              { type: 'text', value: email },
              { type: 'text', value: passwordHash },
              { type: 'text', value: role },
              { type: 'text', value: mobileNumber },
              { type: 'text', value: gender },
              { type: 'text', value: department },
              { type: 'integer', value: String(targetId) },
            ],
          },
        ]);
      } else {
        await dbExecute([
          {
            sql: `UPDATE users
                  SET name = ?, email = ?, role = ?, mobile_number = ?, gender = ?, department = ?
                  WHERE id = ?`,
            args: [
              { type: 'text', value: name },
              { type: 'text', value: email },
              { type: 'text', value: role },
              { type: 'text', value: mobileNumber },
              { type: 'text', value: gender },
              { type: 'text', value: department },
              { type: 'integer', value: String(targetId) },
            ],
          },
        ]);
      }

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPDATE_USER',
        target: email,
        details: `Updated user details and role (${role})${password ? ' + password reset' : ''}.`,
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'PATCH' && /^\/api\/admin\/users\/\d+\/role$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'DEVELOPER') {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER can change user roles.' });
        return;
      }

      const targetId = Number(pathname.split('/')[4]);
      const body = await readBody(req);
      const nextRole = String(body.role || '').toUpperCase();

      const targetRes = await dbExecute([
        {
          sql: 'SELECT id, email, role, is_protected FROM users WHERE id = ?',
          args: [{ type: 'integer', value: String(targetId) }],
        },
      ]);
      const target = mapRows(targetRes[0])[0];
      if (!target) {
        sendJson(res, 404, { error: 'User not found.' });
        return;
      }

      if (Number(target.is_protected) === 1) {
        await recordAuditLog({
          actorId: actor.id,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'BLOCKED_PROTECTED_ROLE_CHANGE',
          target: String(target.email),
          details: `Blocked attempt to change protected DEVELOPER role to ${nextRole}.`,
        });
        sendJson(res, 403, {
          error: 'Protected DEVELOPER account role cannot be modified or downgraded.',
        });
        return;
      }

      if (!ALLOWED_ADMIN_ROLES.has(nextRole)) {
        sendJson(res, 400, { error: 'Role must be CO-ORDINATOR, SPOC, or OPERATOR.' });
        return;
      }

      await dbExecute([
        {
          sql: 'UPDATE users SET role = ? WHERE id = ?',
          args: [
            { type: 'text', value: nextRole },
            { type: 'integer', value: String(targetId) }],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPDATE_USER_ROLE',
        target: String(target.email),
        details: `Changed role from ${target.role} to ${nextRole}.`,
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'DELETE' && /^\/api\/admin\/users\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor || !isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Co-ordinator or Developer access required.' });
        return;
      }

      const targetId = Number(pathname.split('/')[4]);
      const targetRes = await dbExecute([
        {
          sql: 'SELECT id, email, role, is_protected FROM users WHERE id = ?',
          args: [{ type: 'integer', value: String(targetId) }],
        },
      ]);
      const target = mapRows(targetRes[0])[0];
      if (!target) {
        sendJson(res, 404, { error: 'User not found.' });
        return;
      }

      if (Number(target.is_protected) === 1) {
        await recordAuditLog({
          actorId: actor.id,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: 'BLOCKED_PROTECTED_DELETE',
          target: String(target.email),
          details: 'Blocked attempt to delete permanent protected DEVELOPER account.',
        });
        sendJson(res, 403, { error: 'Permanent DEVELOPER account cannot be deleted.' });
        return;
      }

      await dbExecute([
        {
          sql: 'DELETE FROM users WHERE id = ?',
          args: [{ type: 'integer', value: String(targetId) }],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'DELETE_USER',
        target: String(target.email),
        details: `Deleted ${target.role} account.`,
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/admin/audit-logs') {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'DEVELOPER') {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER can view audit logs.' });
        return;
      }
      const logsRes = await dbExecute([
        'SELECT id, actor_email, actor_role, action, target, details, created_at FROM audit_logs ORDER BY id DESC LIMIT 100',
      ]);
      const logs = mapRows(logsRes[0]).map((l) => ({
        id: Number(l.id),
        actorEmail: String(l.actor_email),
        actorRole: String(l.actor_role),
        action: String(l.action),
        target: String(l.target ?? ''),
        details: String(l.details ?? ''),
        createdAt: String(l.created_at),
      }));
      sendJson(res, 200, { logs });
      return;
    }

    // Public: Only PUBLISHED problem statements (never exposes DRAFT or deleted)
    if (req.method === 'GET' && pathname === '/api/problem-statements') {
      const search = (url.searchParams.get('search') || '').trim().toLowerCase();
      const domain = (url.searchParams.get('domain') || '').trim();
      const category = (url.searchParams.get('category') || '').trim();
      const sortByParam = url.searchParams.get('sortBy') || 'psId';
      const sortOrderParam = url.searchParams.get('sortOrder') === 'desc' ? 'DESC' : 'ASC';
      const sortCol = PS_SORT_COLUMNS[sortByParam] || 'ps_id';

      const conditions: string[] = [`status = 'PUBLISHED'`];
      const args: Array<{ type: 'text' | 'integer'; value: string }> = [];

      if (domain && domain !== 'All') {
        conditions.push('domain = ?');
        args.push({ type: 'text', value: domain });
      }
      if (category && category !== 'All') {
        conditions.push('category = ?');
        args.push({ type: 'text', value: category });
      }
      if (search) {
        const pattern = `%${search}%`;
        conditions.push(
          '(LOWER(ps_id) LIKE ? OR LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(domain) LIKE ? OR LOWER(organization) LIKE ?)'
        );
        for (let i = 0; i < 5; i += 1) {
          args.push({ type: 'text', value: pattern });
        }
      }

      const whereSql = `WHERE ${conditions.join(' AND ')}`;
      const results = await dbExecute([
        {
          sql: `SELECT id, ps_id, title, description, domain, organization, category, eligibility,
                       attachment_url, attachment_name, release_year, status,
                       published_by_email, published_at, created_at, updated_at
                FROM problem_statements ${whereSql}
                ORDER BY ${sortCol} ${sortOrderParam}, id DESC`,
          args,
        },
        `SELECT DISTINCT domain FROM problem_statements WHERE status = 'PUBLISHED' ORDER BY domain ASC`,
        `SELECT DISTINCT category FROM problem_statements WHERE status = 'PUBLISHED' ORDER BY category ASC`,
      ]);

      const items = mapRows(results[0]).map(mapProblemStatementRow);
      const domains = mapRows(results[1])
        .map((r) => String(r.domain))
        .filter(Boolean);
      const categories = mapRows(results[2])
        .map((r) => String(r.category))
        .filter(Boolean);

      sendJson(res, 200, { items, total: items.length, domains, categories });
      return;
    }

    // Admin/Developer/SPOC/Operator: List problem statements with search, filter, sort & pagination
    if (req.method === 'GET' && pathname === '/api/admin/problem-statements') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!canViewPortalData(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }

      const search = (url.searchParams.get('search') || '').trim().toLowerCase();
      const domain = (url.searchParams.get('domain') || '').trim();
      const category = (url.searchParams.get('category') || '').trim();
      const statusFilter = (url.searchParams.get('status') || '').trim().toUpperCase();
      const sortByParam = url.searchParams.get('sortBy') || 'updatedAt';
      const sortOrderParam = url.searchParams.get('sortOrder') === 'asc' ? 'ASC' : 'DESC';
      const sortCol = PS_SORT_COLUMNS[sortByParam] || 'updated_at';
      const page = Math.max(1, Number(url.searchParams.get('page') || 1) || 1);
      const pageSize = Math.min(500, Math.max(1, Number(url.searchParams.get('pageSize') || 10) || 10));
      const offset = (page - 1) * pageSize;

      const conditions: string[] = [];
      const args: Array<{ type: 'text' | 'integer'; value: string }> = [];

      if (statusFilter && statusFilter !== 'ALL' && ALLOWED_PS_STATUSES.has(statusFilter)) {
        conditions.push('status = ?');
        args.push({ type: 'text', value: statusFilter });
      }
      if (domain && domain !== 'All') {
        conditions.push('domain = ?');
        args.push({ type: 'text', value: domain });
      }
      if (category && category !== 'All') {
        conditions.push('category = ?');
        args.push({ type: 'text', value: category });
      }
      if (search) {
        const pattern = `%${search}%`;
        conditions.push(
          '(LOWER(ps_id) LIKE ? OR LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(domain) LIKE ? OR LOWER(organization) LIKE ?)'
        );
        for (let i = 0; i < 5; i += 1) {
          args.push({ type: 'text', value: pattern });
        }
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const results = await dbExecute([
        {
          sql: `SELECT COUNT(*) AS total FROM problem_statements ${whereSql}`,
          args,
        },
        {
          sql: `SELECT id, ps_id, title, description, domain, organization, category, eligibility,
                       attachment_url, attachment_name, release_year, status,
                       published_by_email, published_at, created_at, updated_at
                FROM problem_statements ${whereSql}
                ORDER BY ${sortCol} ${sortOrderParam}, id DESC
                LIMIT ? OFFSET ?`,
          args: [
            ...args,
            { type: 'integer', value: String(pageSize) },
            { type: 'integer', value: String(offset) },
          ],
        },
        `SELECT COUNT(*) AS total_all,
                SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END) AS published_count,
                SUM(CASE WHEN status = 'DRAFT' THEN 1 ELSE 0 END) AS draft_count,
                SUM(CASE WHEN status = 'ARCHIVED' THEN 1 ELSE 0 END) AS archived_count
         FROM problem_statements`,
        `SELECT DISTINCT domain FROM problem_statements ORDER BY domain ASC`,
        `SELECT DISTINCT organization FROM problem_statements WHERE organization != '' ORDER BY organization ASC`,
      ]);

      const total = Number(mapRows(results[0])[0]?.total ?? 0);
      const items = mapRows(results[1]).map(mapProblemStatementRow);
      const statsRow = mapRows(results[2])[0] || {};
      const domains = dedupeCaseInsensitive(
        mapRows(results[3]).map((r) => String(r.domain ?? ''))
      );
      const organizations = dedupeCaseInsensitive(
        mapRows(results[4]).map((r) => String(r.organization ?? ''))
      );

      sendJson(res, 200, {
        items,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        stats: {
          total: Number(statsRow.total_all ?? 0),
          published: Number(statsRow.published_count ?? 0),
          draft: Number(statsRow.draft_count ?? 0),
          archived: Number(statsRow.archived_count ?? 0),
        },
        domains,
        organizations,
      });
      return;
    }

    // Admin/Developer: Preview next sequential Problem Statement ID
    if (req.method === 'GET' && pathname === '/api/admin/problem-statements/next-id') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }
      const nextId = await peekNextProblemStatementId();
      sendJson(res, 200, { nextId });
      return;
    }

    // Admin/Co-ordinator: Bulk import problem statements (validated rows from Excel)
    if (req.method === 'POST' && pathname === '/api/admin/problem-statements/bulk-import') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Co-ordinator or Developer access required.' });
        return;
      }

      const body = await readBody(req);
      const rawItems = Array.isArray(body.items) ? body.items : null;
      if (!rawItems || rawItems.length === 0) {
        sendJson(res, 400, { error: 'Please provide at least one problem statement row to import.' });
        return;
      }
      if (rawItems.length > 300) {
        sendJson(res, 400, { error: 'Maximum 300 problem statements can be imported in a single batch.' });
        return;
      }

      const validatedPayloads: ProblemStatementPayload[] = [];
      const rowErrors: string[] = [];
      rawItems.forEach((raw, idx) => {
        const rowObj = raw && typeof raw === 'object' ? { ...(raw as Record<string, unknown>) } : {};
        if (!String(rowObj.organization ?? '').trim()) {
          rowObj.organization = 'Trinity College of Engineering and Technology (Autonomous), Peddapalli.';
        }
        if (!String(rowObj.description ?? '').trim() && String(rowObj.title ?? '').trim()) {
          rowObj.description = String(rowObj.title).trim();
        }
        const check = validateProblemStatementInput(rowObj);
        if (check.error || !check.data) {
          rowErrors.push(`Row ${idx + 1}: ${check.error || 'Invalid data.'}`);
        } else {
          validatedPayloads.push(check.data);
        }
      });

      if (rowErrors.length > 0) {
        sendJson(res, 400, {
          error: `Validation failed for ${rowErrors.length} row(s): ${rowErrors.slice(0, 5).join(' | ')}`,
          rowErrors,
        });
        return;
      }

      const now = new Date().toISOString();
      const createdPsIds = await allocateProblemStatementIdBatch(validatedPayloads.length);

      const canonicalRes = await dbExecute([
        `SELECT DISTINCT domain FROM problem_statements WHERE domain != ''`,
        `SELECT DISTINCT organization FROM problem_statements WHERE organization != ''`,
      ]);
      const domainMap = new Map<string, string>();
      for (const row of mapRows(canonicalRes[0])) {
        const val = String(row.domain ?? '').trim();
        if (val) domainMap.set(val.toLowerCase(), val);
      }
      const orgMap = new Map<string, string>();
      for (const row of mapRows(canonicalRes[1])) {
        const val = String(row.organization ?? '').trim();
        if (val) orgMap.set(val.toLowerCase(), val);
      }

      const insertStatements = validatedPayloads.map((payload, idx) => {
        const psId = createdPsIds[idx];
        const cleanedDomain = payload.domain.replace(/\s+/g, ' ').trim();
        const canonicalDomain = domainMap.get(cleanedDomain.toLowerCase()) ?? cleanedDomain;
        if (cleanedDomain && !domainMap.has(cleanedDomain.toLowerCase())) {
          domainMap.set(cleanedDomain.toLowerCase(), canonicalDomain);
        }

        const cleanedOrg = payload.organization.replace(/\s+/g, ' ').trim();
        const canonicalOrg = orgMap.get(cleanedOrg.toLowerCase()) ?? cleanedOrg;
        if (cleanedOrg && !orgMap.has(cleanedOrg.toLowerCase())) {
          orgMap.set(cleanedOrg.toLowerCase(), canonicalOrg);
        }

        const isPublished = payload.status === 'PUBLISHED';
        return {
          sql: `INSERT INTO problem_statements (
                  ps_id, title, description, domain, organization, category, eligibility,
                  attachment_url, attachment_name, release_year, status,
                  created_by, published_by, published_by_email, published_at, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 2026, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            { type: 'text' as const, value: psId },
            { type: 'text' as const, value: payload.title },
            { type: 'text' as const, value: payload.description },
            { type: 'text' as const, value: canonicalDomain },
            { type: 'text' as const, value: canonicalOrg },
            { type: 'text' as const, value: payload.category },
            { type: 'text' as const, value: payload.eligibility },
            { type: 'text' as const, value: payload.attachmentUrl },
            { type: 'text' as const, value: payload.attachmentName },
            { type: 'text' as const, value: payload.status },
            { type: 'integer' as const, value: String(actor.id) },
            isPublished
              ? { type: 'integer' as const, value: String(actor.id) }
              : { type: 'null' as const },
            { type: 'text' as const, value: isPublished ? actor.email : '' },
            { type: 'text' as const, value: isPublished ? now : '' },
            { type: 'text' as const, value: now },
            { type: 'text' as const, value: now },
          ],
        };
      });

      const BATCH_SIZE = 50;
      for (let i = 0; i < insertStatements.length; i += BATCH_SIZE) {
        await dbExecute(insertStatements.slice(i, i + BATCH_SIZE));
      }

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'BULK_IMPORT_PROBLEM_STATEMENTS',
        target: `${createdPsIds.length} statements`,
        details: `Bulk imported ${createdPsIds.length} problem statements (${createdPsIds[0]} to ${
          createdPsIds[createdPsIds.length - 1]
        }).`,
      });

      sendJson(res, 201, {
        ok: true,
        importedCount: createdPsIds.length,
        psIds: createdPsIds,
      });
      return;
    }

    // Admin/Developer: Create problem statement (atomic sequential ID generated on backend)
    if (req.method === 'POST' && pathname === '/api/admin/problem-statements') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can create problem statements.' });
        return;
      }

      const body = await readBody(req);
      const parsed = validateProblemStatementInput(body);
      if (parsed.error || !parsed.data) {
        sendJson(res, 400, { error: parsed.error || 'Invalid input.' });
        return;
      }

      const d = parsed.data;
      const [canonicalDomain, canonicalOrg, generatedPsId] = await Promise.all([
        resolveCanonicalPsField('domain', d.domain),
        resolveCanonicalPsField('organization', d.organization),
        allocateNextProblemStatementId(),
      ]);
      const releaseYear = Number(process.env.HACKATHON_YEAR) || 2026;
      const now = new Date().toISOString();
      // Rule: Every newly created problem statement is saved as DRAFT by default.
      await dbExecute([
        {
          sql: `INSERT INTO problem_statements
                (ps_id, title, description, domain, organization, category, eligibility,
                 attachment_url, attachment_name, release_year, status, created_by, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, ?, ?)`,
          args: [
            { type: 'text', value: generatedPsId },
            { type: 'text', value: d.title },
            { type: 'text', value: d.description },
            { type: 'text', value: canonicalDomain },
            { type: 'text', value: canonicalOrg },
            { type: 'text', value: d.category },
            { type: 'text', value: d.eligibility },
            { type: 'text', value: d.attachmentUrl },
            { type: 'text', value: d.attachmentName },
            { type: 'integer', value: String(releaseYear) },
            { type: 'integer', value: String(actor.id) },
            { type: 'text', value: now },
            { type: 'text', value: now },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CREATE_PROBLEM_STATEMENT',
        target: generatedPsId,
        details: `Created "${d.title}" as DRAFT (${releaseYear}).`,
      });

      sendJson(res, 201, { ok: true, psId: generatedPsId, status: 'DRAFT' });
      return;
    }

    // Admin/Developer: Bulk publish selected problem statements in an atomic transaction
    if (req.method === 'POST' && pathname === '/api/admin/problem-statements/bulk-publish') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can publish problem statements.' });
        return;
      }

      const body = await readBody(req);
      const rawIds = Array.isArray(body.ids) ? body.ids : [];
      const ids = Array.from(
        new Set(
          rawIds
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n > 0)
        )
      );
      if (ids.length === 0 || ids.length > 100) {
        sendJson(res, 400, { error: 'Select between 1 and 100 valid problem statements to publish.' });
        return;
      }

      const placeholders = ids.map(() => '?').join(', ');
      const idArgs = ids.map((id) => ({ type: 'integer' as const, value: String(id) }));

      const existingRes = await dbExecute([
        {
          sql: `SELECT id, ps_id, title, status FROM problem_statements WHERE id IN (${placeholders})`,
          args: idArgs,
        },
      ]);
      const foundRows = mapRows(existingRes[0]);
      if (foundRows.length === 0) {
        sendJson(res, 404, { error: 'No matching problem statements found.' });
        return;
      }

      const now = new Date().toISOString();
      const targetIds = foundRows.map((r) => String(r.ps_id)).join(', ');

      await dbExecute([
        {
          sql: `UPDATE problem_statements
                SET status = 'PUBLISHED',
                    published_by = ?,
                    published_by_email = ?,
                    published_at = ?,
                    updated_at = ?
                WHERE id IN (${placeholders})`,
          args: [
            { type: 'integer', value: String(actor.id) },
            { type: 'text', value: actor.email },
            { type: 'text', value: now },
            { type: 'text', value: now },
            ...idArgs,
          ],
        },
        {
          sql: `INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, target, details, created_at)
                VALUES (?, ?, ?, 'BULK_PUBLISH_PROBLEM_STATEMENTS', ?, ?, ?)`,
          args: [
            { type: 'integer', value: String(actor.id) },
            { type: 'text', value: actor.email },
            { type: 'text', value: actor.role },
            { type: 'text', value: `${foundRows.length} statements` },
            { type: 'text', value: `Published ${targetIds}` },
            { type: 'text', value: now },
          ],
        },
      ]);

      sendJson(res, 200, { ok: true, publishedCount: foundRows.length, psIds: foundRows.map((r) => String(r.ps_id)) });
      return;
    }

    // Admin/Developer: Update problem statement (retains original ps_id)
    if (req.method === 'PATCH' && /^\/api\/admin\/problem-statements\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can edit problem statements.' });
        return;
      }

      const id = Number(pathname.split('/')[4]);
      const targetRes = await dbExecute([
        {
          sql: 'SELECT id, ps_id FROM problem_statements WHERE id = ?',
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);
      const targetRow = mapRows(targetRes[0])[0];
      if (!targetRow) {
        sendJson(res, 404, { error: 'Problem statement not found.' });
        return;
      }

      const body = await readBody(req);
      const parsed = validateProblemStatementInput(body);
      if (parsed.error || !parsed.data) {
        sendJson(res, 400, { error: parsed.error || 'Invalid input.' });
        return;
      }

      const d = parsed.data;
      const [canonicalDomain, canonicalOrg] = await Promise.all([
        resolveCanonicalPsField('domain', d.domain),
        resolveCanonicalPsField('organization', d.organization),
      ]);
      const originalPsId = String(targetRow.ps_id);
      const now = new Date().toISOString();
      await dbExecute([
        {
          sql: `UPDATE problem_statements
                SET title = ?, description = ?, domain = ?, organization = ?,
                    category = ?, eligibility = ?, attachment_url = ?, attachment_name = ?,
                    status = ?, updated_at = ?
                WHERE id = ?`,
          args: [
            { type: 'text', value: d.title },
            { type: 'text', value: d.description },
            { type: 'text', value: canonicalDomain },
            { type: 'text', value: canonicalOrg },
            { type: 'text', value: d.category },
            { type: 'text', value: d.eligibility },
            { type: 'text', value: d.attachmentUrl },
            { type: 'text', value: d.attachmentName },
            { type: 'text', value: d.status },
            { type: 'text', value: now },
            { type: 'integer', value: String(id) },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPDATE_PROBLEM_STATEMENT',
        target: originalPsId,
        details: `Updated "${d.title}" (${d.status}).`,
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    // Admin/Developer: Publish / Unpublish problem statement
    if (req.method === 'PATCH' && /^\/api\/admin\/problem-statements\/\d+\/status$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can change status.' });
        return;
      }

      const id = Number(pathname.split('/')[4]);
      const body = await readBody(req);
      const nextStatus = String(body.status ?? '').trim().toUpperCase();
      if (!ALLOWED_PS_STATUSES.has(nextStatus)) {
        sendJson(res, 400, { error: 'Status must be DRAFT, PUBLISHED, or ARCHIVED.' });
        return;
      }

      const targetRes = await dbExecute([
        {
          sql: 'SELECT id, ps_id, title FROM problem_statements WHERE id = ?',
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);
      const target = mapRows(targetRes[0])[0];
      if (!target) {
        sendJson(res, 404, { error: 'Problem statement not found.' });
        return;
      }

      const now = new Date().toISOString();
      if (nextStatus === 'PUBLISHED') {
        await dbExecute([
          {
            sql: `UPDATE problem_statements
                  SET status = 'PUBLISHED', published_by = ?, published_by_email = ?, published_at = ?, updated_at = ?
                  WHERE id = ?`,
            args: [
              { type: 'integer', value: String(actor.id) },
              { type: 'text', value: actor.email },
              { type: 'text', value: now },
              { type: 'text', value: now },
              { type: 'integer', value: String(id) },
            ],
          },
        ]);
      } else {
        await dbExecute([
          {
            sql: 'UPDATE problem_statements SET status = ?, updated_at = ? WHERE id = ?',
            args: [
              { type: 'text', value: nextStatus },
              { type: 'text', value: now },
              { type: 'integer', value: String(id) },
            ],
          },
        ]);
      }

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action:
          nextStatus === 'PUBLISHED'
            ? 'PUBLISH_PROBLEM_STATEMENT'
            : nextStatus === 'ARCHIVED'
            ? 'ARCHIVE_PROBLEM_STATEMENT'
            : 'UNPUBLISH_PROBLEM_STATEMENT',
        target: String(target.ps_id),
        details: `${
          nextStatus === 'PUBLISHED'
            ? 'Published'
            : nextStatus === 'ARCHIVED'
            ? 'Archived'
            : 'Unpublished'
        } "${target.title}".`,
      });

      sendJson(res, 200, { ok: true, status: nextStatus });
      return;
    }

    // Admin/Developer: Delete problem statement
    if (req.method === 'DELETE' && /^\/api\/admin\/problem-statements\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can delete problem statements.' });
        return;
      }

      const id = Number(pathname.split('/')[4]);
      const targetRes = await dbExecute([
        {
          sql: 'SELECT id, ps_id, title FROM problem_statements WHERE id = ?',
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);
      const target = mapRows(targetRes[0])[0];
      if (!target) {
        sendJson(res, 404, { error: 'Problem statement not found.' });
        return;
      }

      await dbExecute([
        {
          sql: 'DELETE FROM problem_statements WHERE id = ?',
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'DELETE_PROBLEM_STATEMENT',
        target: String(target.ps_id),
        details: `Deleted problem statement "${target.title}".`,
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    // Team Leader: Get own team profile, members, and project submission
    if (req.method === 'GET' && pathname === '/api/team/profile') {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'TEAM_LEADER' || !actor.teamId) {
        sendJson(res, 403, { error: 'Forbidden: Team Leader access required.' });
        return;
      }

      const results = await dbExecute([
        {
          sql: `SELECT id, team_id, team_name, full_name, gmail, gender, mobile_number,
                       registration_type, college_name, course_type, department_code,
                       role_designation, organization_name, participation_mode, created_at
                FROM registered_teams WHERE team_id = ?`,
          args: [{ type: 'text', value: actor.teamId }],
        },
        {
          sql: `SELECT id, team_id, full_name, roll_number, email, phone, department, role_in_team, created_at
                FROM team_members WHERE team_id = ? ORDER BY id ASC`,
          args: [{ type: 'text', value: actor.teamId }],
        },
        {
          sql: `SELECT id, team_id, ps_id, ps_title, proposed_solution,
                       pdf_filename, pdf_size, pptx_filename, pptx_size, submitted_at, updated_at
                FROM project_submissions WHERE team_id = ?`,
          args: [{ type: 'text', value: actor.teamId }],
        },
      ]);

      const teamRow = mapRows(results[0])[0];
      if (!teamRow) {
        sendJson(res, 404, { error: 'Team not found.' });
        return;
      }

      const members = mapRows(results[1]).map((m) => ({
        id: Number(m.id),
        teamId: String(m.team_id),
        fullName: String(m.full_name),
        rollNumber: String(m.roll_number ?? ''),
        email: String(m.email ?? ''),
        phone: String(m.phone ?? ''),
        department: String(m.department ?? ''),
        roleInTeam: String(m.role_in_team ?? 'Member'),
        attendance: (String(m.attendance || 'UNMARKED') as 'UNMARKED' | 'PRESENT' | 'ABSENT'),
        createdAt: String(m.created_at),
      }));

      const subRow = mapRows(results[2])[0];
      const submission = subRow
        ? {
            id: Number(subRow.id),
            teamId: String(subRow.team_id),
            psId: String(subRow.ps_id),
            psTitle: String(subRow.ps_title ?? ''),
            proposedSolution: String(subRow.proposed_solution),
            pdfFilename: String(subRow.pdf_filename ?? ''),
            pdfSize: Number(subRow.pdf_size ?? 0),
            hasPdf: Boolean(subRow.pdf_filename),
            pptxFilename: String(subRow.pptx_filename ?? ''),
            pptxSize: Number(subRow.pptx_size ?? 0),
            hasPptx: Boolean(subRow.pptx_filename),
            submittedAt: String(subRow.submitted_at),
            updatedAt: String(subRow.updated_at),
          }
        : null;

      sendJson(res, 200, {
        team: {
          id: Number(teamRow.id),
          teamId: String(teamRow.team_id),
          teamName: String(teamRow.team_name),
          fullName: String(teamRow.full_name),
          gmail: String(teamRow.gmail),
          gender: String(teamRow.gender),
          mobileNumber: String(teamRow.mobile_number),
          createdAt: String(teamRow.created_at),
        },
        members,
        submission,
      });
      return;
    }

    // Team Leader: Add team member (up to 5 additional members)
    if (req.method === 'POST' && pathname === '/api/team/members') {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'TEAM_LEADER' || !actor.teamId) {
        sendJson(res, 403, { error: 'Forbidden: Team Leader access required.' });
        return;
      }

      const body = await readBody(req);
      const fullName = String(body.fullName ?? '').replace(/\s+/g, ' ').trim();
      const rollNumber = String(body.rollNumber ?? '').trim();
      const email = String(body.email ?? '').trim().toLowerCase();
      const phone = String(body.phone ?? '').trim();
      const department = String(body.department ?? '').trim();
      const roleInTeam = String(body.roleInTeam ?? 'Member').trim() || 'Member';

      if (fullName.length < 2 || fullName.length > 100) {
        sendJson(res, 400, { error: 'Member full name must be between 2 and 100 characters.' });
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Enter a valid member email address.' });
        return;
      }
      if (phone && !/^\+?\d{10,15}$/.test(phone.replace(/[\s-]/g, ''))) {
        sendJson(res, 400, { error: 'Enter a valid 10-digit phone number.' });
        return;
      }

      const countRes = await dbExecute([
        {
          sql: 'SELECT COUNT(*) AS cnt FROM team_members WHERE team_id = ?',
          args: [{ type: 'text', value: actor.teamId }],
        },
      ]);
      const count = Number(mapRows(countRes[0])[0]?.cnt ?? 0);
      if (count >= 5) {
        sendJson(res, 400, {
          error: 'Maximum team size reached (1 Team Leader + 5 additional members).',
        });
        return;
      }

      const now = new Date().toISOString();
      await dbExecute([
        {
          sql: `INSERT INTO team_members (team_id, full_name, roll_number, email, phone, department, role_in_team, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            { type: 'text', value: actor.teamId },
            { type: 'text', value: fullName },
            { type: 'text', value: rollNumber },
            { type: 'text', value: email },
            { type: 'text', value: phone },
            { type: 'text', value: department },
            { type: 'text', value: roleInTeam },
            { type: 'text', value: now },
          ],
        },
      ]);

      sendJson(res, 201, { ok: true });
      return;
    }

    // Team Leader: Update team member
    if (req.method === 'PATCH' && /^\/api\/team\/members\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'TEAM_LEADER' || !actor.teamId) {
        sendJson(res, 403, { error: 'Forbidden: Team Leader access required.' });
        return;
      }

      const memberId = Number(pathname.split('/')[4]);
      const body = await readBody(req);
      const fullName = String(body.fullName ?? '').replace(/\s+/g, ' ').trim();
      const rollNumber = String(body.rollNumber ?? '').trim();
      const email = String(body.email ?? '').trim().toLowerCase();
      const phone = String(body.phone ?? '').trim();
      const department = String(body.department ?? '').trim();
      const roleInTeam = String(body.roleInTeam ?? 'Member').trim() || 'Member';

      if (fullName.length < 2 || fullName.length > 100) {
        sendJson(res, 400, { error: 'Member full name must be between 2 and 100 characters.' });
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Enter a valid member email address.' });
        return;
      }
      if (phone && !/^\+?\d{10,15}$/.test(phone.replace(/[\s-]/g, ''))) {
        sendJson(res, 400, { error: 'Enter a valid 10-digit phone number.' });
        return;
      }

      const existingRes = await dbExecute([
        {
          sql: 'SELECT id FROM team_members WHERE id = ? AND team_id = ?',
          args: [
            { type: 'integer', value: String(memberId) },
            { type: 'text', value: actor.teamId },
          ],
        },
      ]);
      if (mapRows(existingRes[0]).length === 0) {
        sendJson(res, 404, { error: 'Team member not found.' });
        return;
      }

      await dbExecute([
        {
          sql: `UPDATE team_members
                SET full_name = ?, roll_number = ?, email = ?, phone = ?, department = ?, role_in_team = ?
                WHERE id = ? AND team_id = ?`,
          args: [
            { type: 'text', value: fullName },
            { type: 'text', value: rollNumber },
            { type: 'text', value: email },
            { type: 'text', value: phone },
            { type: 'text', value: department },
            { type: 'text', value: roleInTeam },
            { type: 'integer', value: String(memberId) },
            { type: 'text', value: actor.teamId },
          ],
        },
      ]);

      sendJson(res, 200, { ok: true });
      return;
    }

    // Team Leader: Delete team member
    if (req.method === 'DELETE' && /^\/api\/team\/members\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'TEAM_LEADER' || !actor.teamId) {
        sendJson(res, 403, { error: 'Forbidden: Team Leader access required.' });
        return;
      }

      const memberId = Number(pathname.split('/')[4]);
      const existingRes = await dbExecute([
        {
          sql: 'SELECT id FROM team_members WHERE id = ? AND team_id = ?',
          args: [
            { type: 'integer', value: String(memberId) },
            { type: 'text', value: actor.teamId },
          ],
        },
      ]);
      if (mapRows(existingRes[0]).length === 0) {
        sendJson(res, 404, { error: 'Team member not found.' });
        return;
      }

      await dbExecute([
        {
          sql: 'DELETE FROM team_members WHERE id = ? AND team_id = ?',
          args: [
            { type: 'integer', value: String(memberId) },
            { type: 'text', value: actor.teamId },
          ],
        },
      ]);

      sendJson(res, 200, { ok: true });
      return;
    }

    // Team Leader: Submit or update project submission (Problem Statement + Proposed Solution + PDF)
    if (req.method === 'POST' && pathname === '/api/team/submission') {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'TEAM_LEADER' || !actor.teamId) {
        sendJson(res, 403, { error: 'Forbidden: Team Leader access required.' });
        return;
      }

      const body = await readBody(req);
      const psId = String(body.psId ?? '').trim();
      const proposedSolution = String(body.proposedSolution ?? '').trim();
      const pdfFilename = String(body.pdfFilename ?? '').trim();
      const pdfData = String(body.pdfData ?? '').trim();
      const pptxFilename = String(body.pptxFilename ?? '').trim();
      const pptxData = String(body.pptxData ?? '').trim();

      if (!psId) {
        sendJson(res, 400, { error: 'Please select a published Problem Statement.' });
        return;
      }
      if (proposedSolution.length < 300 || proposedSolution.length > 10000) {
        sendJson(res, 400, {
          error: 'Proposed solution must be between 300 and 10000 characters.',
        });
        return;
      }

      const psRes = await dbExecute([
        {
          sql: `SELECT ps_id, title FROM problem_statements WHERE ps_id = ? AND status = 'PUBLISHED'`,
          args: [{ type: 'text', value: psId }],
        },
        {
          sql: `SELECT id, pdf_filename, pdf_data, pdf_size, pptx_filename, pptx_data, pptx_size, submitted_at
                FROM project_submissions WHERE team_id = ?`,
          args: [{ type: 'text', value: actor.teamId }],
        },
      ]);

      const psRow = mapRows(psRes[0])[0];
      if (!psRow) {
        sendJson(res, 400, { error: 'Selected Problem Statement is not available or not published.' });
        return;
      }

      const existingSub = mapRows(psRes[1])[0];
      let finalPdfFilename = existingSub ? String(existingSub.pdf_filename ?? '') : '';
      let finalPdfData = existingSub ? String(existingSub.pdf_data ?? '') : '';
      let finalPdfSize = existingSub ? Number(existingSub.pdf_size ?? 0) : 0;
      let finalPptxFilename = existingSub ? String(existingSub.pptx_filename ?? '') : '';
      let finalPptxData = existingSub ? String(existingSub.pptx_data ?? '') : '';
      let finalPptxSize = existingSub ? Number(existingSub.pptx_size ?? 0) : 0;

      if (pdfData) {
        if (!pdfFilename.toLowerCase().endsWith('.pdf')) {
          sendJson(res, 400, { error: 'Only PDF (.pdf) files are allowed.' });
          return;
        }
        if (
          pdfData.startsWith('data:') &&
          !pdfData.startsWith('data:application/pdf;base64,')
        ) {
          sendJson(res, 400, { error: 'Only PDF (application/pdf) files are allowed.' });
          return;
        }
        const cleanBase64 = pdfData.replace(/^data:application\/pdf;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        if (buffer.byteLength === 0 || buffer.byteLength > 3 * 1024 * 1024) {
          sendJson(res, 400, { error: 'Project PDF must be between 1 byte and 3 MB.' });
          return;
        }
        if (buffer.subarray(0, 5).toString('utf8') !== '%PDF-') {
          sendJson(res, 400, { error: 'Invalid file content. Only valid PDF files are accepted.' });
          return;
        }
        finalPdfFilename = `${actor.teamId}.pdf`;
        finalPdfData = cleanBase64;
        finalPdfSize = buffer.byteLength;
      } else if (!finalPdfData) {
        sendJson(res, 400, { error: 'Please upload your project documentation in PDF format.' });
        return;
      }

      if (pptxData) {
        if (!pptxFilename.toLowerCase().endsWith('.pptx')) {
          sendJson(res, 400, { error: 'Only PowerPoint (.pptx) files are allowed.' });
          return;
        }
        const cleanPptxBase64 = pptxData.replace(/^data:[^;]+;base64,/, '');
        const pptxBuffer = Buffer.from(cleanPptxBase64, 'base64');
        if (pptxBuffer.byteLength === 0 || pptxBuffer.byteLength > 10 * 1024 * 1024) {
          sendJson(res, 400, { error: 'Project PPTX must be between 1 byte and 10 MB.' });
          return;
        }
        if (pptxBuffer[0] !== 0x50 || pptxBuffer[1] !== 0x4b) {
          sendJson(res, 400, { error: 'Invalid file content. Only valid .pptx files are accepted.' });
          return;
        }
        finalPptxFilename = `${actor.teamId}.pptx`;
        finalPptxData = cleanPptxBase64;
        finalPptxSize = pptxBuffer.byteLength;
      }

      const now = new Date().toISOString();
      if (existingSub) {
        await dbExecute([
          {
            sql: `UPDATE project_submissions
                  SET ps_id = ?, ps_title = ?, proposed_solution = ?,
                      pdf_filename = ?, pdf_data = ?, pdf_size = ?,
                      pptx_filename = ?, pptx_data = ?, pptx_size = ?,
                      updated_at = ?
                  WHERE team_id = ?`,
            args: [
              { type: 'text', value: String(psRow.ps_id) },
              { type: 'text', value: String(psRow.title) },
              { type: 'text', value: proposedSolution },
              { type: 'text', value: finalPdfFilename },
              { type: 'text', value: finalPdfData },
              { type: 'integer', value: String(finalPdfSize) },
              { type: 'text', value: finalPptxFilename },
              { type: 'text', value: finalPptxData },
              { type: 'integer', value: String(finalPptxSize) },
              { type: 'text', value: now },
              { type: 'text', value: actor.teamId },
            ],
          },
        ]);
      } else {
        await dbExecute([
          {
            sql: `INSERT INTO project_submissions
                  (team_id, ps_id, ps_title, proposed_solution,
                   pdf_filename, pdf_data, pdf_size,
                   pptx_filename, pptx_data, pptx_size,
                   submitted_at, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              { type: 'text', value: actor.teamId },
              { type: 'text', value: String(psRow.ps_id) },
              { type: 'text', value: String(psRow.title) },
              { type: 'text', value: proposedSolution },
              { type: 'text', value: finalPdfFilename },
              { type: 'text', value: finalPdfData },
              { type: 'integer', value: String(finalPdfSize) },
              { type: 'text', value: finalPptxFilename },
              { type: 'text', value: finalPptxData },
              { type: 'integer', value: String(finalPptxSize) },
              { type: 'text', value: now },
              { type: 'text', value: now },
            ],
          },
        ]);
      }

      sendJson(res, 200, { ok: true, updatedAt: now });
      return;
    }

    // Team Leader / Admin / Developer: Download or view uploaded Project PDF
    if (req.method === 'GET' && pathname === '/api/team/submission/pdf') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      const requestedTeamId = (url.searchParams.get('teamId') || '').trim();
      const targetTeamId =
        actor.role === 'TEAM_LEADER'
          ? actor.teamId
          : canViewPortalData(actor.role)
          ? requestedTeamId
          : null;

      if (!targetTeamId) {
        sendJson(res, 403, { error: 'Forbidden.' });
        return;
      }

      const subRes = await dbExecute([
        {
          sql: 'SELECT pdf_filename, pdf_data FROM project_submissions WHERE team_id = ?',
          args: [{ type: 'text', value: targetTeamId }],
        },
      ]);
      const row = mapRows(subRes[0])[0];
      if (!row || !row.pdf_data) {
        sendJson(res, 404, { error: 'Project PDF not found.' });
        return;
      }

      const pdfBuffer = Buffer.from(String(row.pdf_data), 'base64');
      const safeName = String(row.pdf_filename || 'project-submission.pdf').replace(/[^A-Za-z0-9._-]/g, '_');
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${safeName}"`,
        'Access-Control-Allow-Origin': '*',
      });
      res.end(pdfBuffer);
      return;
    }

    // Public: Get official Idea PPT (.pptx) metadata
    if (req.method === 'GET' && pathname === '/api/public/idea-ppt') {
      const resDb = await dbExecute([
        `SELECT filename, file_size, uploaded_by_email, updated_at
         FROM official_templates WHERE key = 'IDEA_PPT'`,
      ]);
      const row = mapRows(resDb[0])[0];
      if (!row) {
        sendJson(res, 200, { available: false });
        return;
      }
      sendJson(res, 200, {
        available: true,
        filename: String(row.filename),
        fileSize: Number(row.file_size ?? 0),
        uploadedByEmail: String(row.uploaded_by_email ?? ''),
        updatedAt: String(row.updated_at),
      });
      return;
    }

    // Public: Download official Idea PPT (.pptx) uploaded from Admin Dashboard
    if (req.method === 'GET' && pathname === '/api/public/idea-ppt/download') {
      const resDb = await dbExecute([
        `SELECT filename, file_data FROM official_templates WHERE key = 'IDEA_PPT'`,
      ]);
      const row = mapRows(resDb[0])[0];
      if (!row || !row.file_data) {
        sendJson(res, 404, { error: 'Official Idea PPT (.pptx) has not been uploaded yet.' });
        return;
      }
      const pptxBuffer = Buffer.from(String(row.file_data), 'base64');
      const safeName = sanitizeDownloadFilename(
        String(row.filename || 'Official-Idea-Presentation.pptx'),
        'Official-Idea-Presentation.pptx'
      );
      res.writeHead(200, {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(pptxBuffer);
      return;
    }

    // Admin/Developer: Upload or replace official Idea PPT (.pptx)
    if (req.method === 'POST' && pathname === '/api/admin/idea-ppt') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can upload Idea PPT.' });
        return;
      }

      const body = await readBody(req);
      const validated = validateUploadedFile(body.filename, body.fileData, 'pptx', 15 * 1024 * 1024);
      const cleanBase64 = validated.dataUrl.replace(/^data:[^;]+;base64,/, '');
      const safeFilename = validated.filename;
      const now = new Date().toISOString();
      await dbExecute([
        {
          sql: `INSERT INTO official_templates (key, filename, file_data, file_size, uploaded_by_email, updated_at)
                VALUES ('IDEA_PPT', ?, ?, ?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                  filename = excluded.filename,
                  file_data = excluded.file_data,
                  file_size = excluded.file_size,
                  uploaded_by_email = excluded.uploaded_by_email,
                  updated_at = excluded.updated_at`,
          args: [
            { type: 'text', value: safeFilename },
            { type: 'text', value: cleanBase64 },
            { type: 'integer', value: String(validated.size) },
            { type: 'text', value: actor.email },
            { type: 'text', value: now },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPLOAD_IDEA_PPT',
        target: safeFilename,
        details: `Uploaded official Idea PPT (${(validated.size / 1024).toFixed(1)} KB).`,
      });

      sendJson(res, 200, {
        ok: true,
        filename: safeFilename,
        fileSize: validated.size,
        updatedAt: now,
      });
      return;
    }

    // Admin/Developer: Remove official Idea PPT (.pptx)
    if (req.method === 'DELETE' && pathname === '/api/admin/idea-ppt') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can delete Idea PPT.' });
        return;
      }

      await dbExecute([`DELETE FROM official_templates WHERE key = 'IDEA_PPT'`]);
      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'DELETE_IDEA_PPT',
        target: 'IDEA_PPT',
        details: 'Removed official Idea PPT template.',
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    // Public: Get official Guidelines PDF metadata
    if (req.method === 'GET' && pathname === '/api/public/guidelines') {
      const resDb = await dbExecute([
        `SELECT filename, file_size, uploaded_by_email, updated_at
         FROM official_templates WHERE key = 'GUIDELINES'`,
      ]);
      const row = mapRows(resDb[0])[0];
      if (!row) {
        sendJson(res, 200, { available: false });
        return;
      }
      sendJson(res, 200, {
        available: true,
        filename: String(row.filename),
        fileSize: Number(row.file_size ?? 0),
        uploadedByEmail: String(row.uploaded_by_email ?? ''),
        updatedAt: String(row.updated_at),
      });
      return;
    }

    // Public: View/Download official Guidelines PDF uploaded from Admin Dashboard
    if (req.method === 'GET' && pathname === '/api/public/guidelines/download') {
      const resDb = await dbExecute([
        `SELECT filename, file_data FROM official_templates WHERE key = 'GUIDELINES'`,
      ]);
      const row = mapRows(resDb[0])[0];
      if (!row || !row.file_data) {
        sendJson(res, 404, { error: 'Official Guidelines PDF has not been uploaded yet.' });
        return;
      }
      const pdfBuffer = Buffer.from(String(row.file_data), 'base64');
      const safeName = sanitizeDownloadFilename(
        String(row.filename || 'Official-Institute-Guidelines.pdf'),
        'Official-Institute-Guidelines.pdf'
      );
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(pdfBuffer);
      return;
    }

    // Admin/Developer: Upload or replace official Guidelines PDF
    if (req.method === 'POST' && pathname === '/api/admin/guidelines') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can upload Guidelines.' });
        return;
      }

      const body = await readBody(req);
      const validated = validateUploadedFile(body.filename, body.fileData, 'pdf', 15 * 1024 * 1024);
      const cleanBase64 = validated.dataUrl.replace(/^data:[^;]+;base64,/, '');
      const safeFilename = validated.filename;
      const now = new Date().toISOString();
      await dbExecute([
        {
          sql: `INSERT INTO official_templates (key, filename, file_data, file_size, uploaded_by_email, updated_at)
                VALUES ('GUIDELINES', ?, ?, ?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                  filename = excluded.filename,
                  file_data = excluded.file_data,
                  file_size = excluded.file_size,
                  uploaded_by_email = excluded.uploaded_by_email,
                  updated_at = excluded.updated_at`,
          args: [
            { type: 'text', value: safeFilename },
            { type: 'text', value: cleanBase64 },
            { type: 'integer', value: String(validated.size) },
            { type: 'text', value: actor.email },
            { type: 'text', value: now },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPLOAD_GUIDELINES',
        target: safeFilename,
        details: `Uploaded official Guidelines PDF (${(validated.size / 1024).toFixed(1)} KB).`,
      });

      sendJson(res, 200, {
        ok: true,
        filename: safeFilename,
        fileSize: validated.size,
        updatedAt: now,
      });
      return;
    }

    // Admin/Developer: Remove official Guidelines PDF
    if (req.method === 'DELETE' && pathname === '/api/admin/guidelines') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can delete Guidelines.' });
        return;
      }

      await dbExecute([`DELETE FROM official_templates WHERE key = 'GUIDELINES'`]);
      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'DELETE_GUIDELINES',
        target: 'GUIDELINES',
        details: 'Removed official Guidelines PDF.',
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    // Team Leader / Admin / Developer / SPOC: Download uploaded Project PPTX
    if (req.method === 'GET' && pathname === '/api/team/submission/pptx') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      const requestedTeamId = (url.searchParams.get('teamId') || '').trim();
      const targetTeamId =
        actor.role === 'TEAM_LEADER'
          ? actor.teamId
          : canViewPortalData(actor.role)
          ? requestedTeamId
          : null;

      if (!targetTeamId) {
        sendJson(res, 403, { error: 'Forbidden.' });
        return;
      }

      const subRes = await dbExecute([
        {
          sql: 'SELECT pptx_filename, pptx_data FROM project_submissions WHERE team_id = ?',
          args: [{ type: 'text', value: targetTeamId }],
        },
      ]);
      const row = mapRows(subRes[0])[0];
      if (!row || !row.pptx_data) {
        sendJson(res, 404, { error: 'Project PPTX not found.' });
        return;
      }

      const pptxBuffer = Buffer.from(String(row.pptx_data), 'base64');
      const safeName = String(row.pptx_filename || `${targetTeamId}.pptx`).replace(
        /[^A-Za-z0-9._-]/g,
        '_'
      );
      res.writeHead(200, {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Access-Control-Allow-Origin': '*',
      });
      res.end(pptxBuffer);
      return;
    }

    // Public: List uploaded team PPTX presentations for landing page download
    if (req.method === 'GET' && pathname === '/api/public/submissions/pptx') {
      const resDb = await dbExecute([
        `SELECT ps.team_id, rt.team_name, ps.ps_id, ps.ps_title,
                ps.pptx_filename, ps.pptx_size, ps.updated_at
         FROM project_submissions ps
         LEFT JOIN registered_teams rt ON rt.team_id = ps.team_id
         WHERE ps.pptx_filename != '' AND ps.pptx_data != ''
         ORDER BY ps.updated_at DESC`,
      ]);
      const items = mapRows(resDb[0]).map((r) => ({
        teamId: String(r.team_id),
        teamName: String(r.team_name ?? r.team_id),
        psId: String(r.ps_id),
        psTitle: String(r.ps_title ?? ''),
        pptxFilename: String(r.pptx_filename),
        pptxSize: Number(r.pptx_size ?? 0),
        updatedAt: String(r.updated_at),
      }));
      sendJson(res, 200, { items });
      return;
    }

    // Public: Download a team's uploaded PPTX presentation from landing page
    if (req.method === 'GET' && /^\/api\/public\/submissions\/[^/]+\/pptx$/.test(pathname)) {
      const targetTeamId = decodeURIComponent(pathname.split('/')[4] || '').trim();
      const subRes = await dbExecute([
        {
          sql: `SELECT pptx_filename, pptx_data FROM project_submissions
                WHERE team_id = ? AND pptx_filename != '' AND pptx_data != ''`,
          args: [{ type: 'text', value: targetTeamId }],
        },
      ]);
      const row = mapRows(subRes[0])[0];
      if (!row || !row.pptx_data) {
        sendJson(res, 404, { error: 'Presentation PPTX not found.' });
        return;
      }
      const pptxBuffer = Buffer.from(String(row.pptx_data), 'base64');
      const safeName = String(row.pptx_filename || `${targetTeamId}.pptx`).replace(
        /[^A-Za-z0-9._-]/g,
        '_'
      );
      res.writeHead(200, {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Access-Control-Allow-Origin': '*',
      });
      res.end(pptxBuffer);
      return;
    }

    // Admin / Developer / SPOC / Team Leader (own): Get full team details, members, submission & PS
    if (req.method === 'GET' && /^\/api\/teams\/[^/]+\/details$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }

      const requestedTeamId = decodeURIComponent(pathname.split('/')[3] || '').trim();
      const isAllowed =
        isAdminOrDev(actor.role) ||
        actor.role === 'SPOC' ||
        (actor.role === 'TEAM_LEADER' && actor.teamId === requestedTeamId);

      if (!isAllowed) {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }

      const results = await dbExecute([
        {
          sql: `SELECT id, team_id, team_name, full_name, gmail, gender, mobile_number,
                       registration_type, college_name, course_type, department_code,
                       role_designation, organization_name, participation_mode,
                       team_attendance, leader_attendance, attendance_updated_at, attendance_updated_by,
                       created_at
                FROM registered_teams WHERE team_id = ?`,
          args: [{ type: 'text', value: requestedTeamId }],
        },
        {
          sql: `SELECT id, team_id, full_name, roll_number, email, phone, department, role_in_team, attendance, created_at
                FROM team_members WHERE team_id = ? ORDER BY id ASC`,
          args: [{ type: 'text', value: requestedTeamId }],
        },
        {
          sql: `SELECT id, team_id, ps_id, ps_title, proposed_solution,
                       pdf_filename, pdf_size, pptx_filename, pptx_size, submitted_at, updated_at
                FROM project_submissions WHERE team_id = ?`,
          args: [{ type: 'text', value: requestedTeamId }],
        },
      ]);

      const teamRow = mapRows(results[0])[0];
      if (!teamRow) {
        sendJson(res, 404, { error: 'Team not found.' });
        return;
      }

      const members = mapRows(results[1]).map((m) => ({
        id: Number(m.id),
        teamId: String(m.team_id),
        fullName: String(m.full_name),
        rollNumber: String(m.roll_number ?? ''),
        email: String(m.email ?? ''),
        phone: String(m.phone ?? ''),
        department: String(m.department ?? ''),
        roleInTeam: String(m.role_in_team ?? 'Member'),
        attendance: (String(m.attendance || 'UNMARKED') as 'UNMARKED' | 'PRESENT' | 'ABSENT'),
        createdAt: String(m.created_at),
      }));

      const subRow = mapRows(results[2])[0];
      const submission = subRow
        ? {
            id: Number(subRow.id),
            teamId: String(subRow.team_id),
            psId: String(subRow.ps_id),
            psTitle: String(subRow.ps_title ?? ''),
            proposedSolution: String(subRow.proposed_solution),
            pdfFilename: String(subRow.pdf_filename ?? ''),
            pdfSize: Number(subRow.pdf_size ?? 0),
            hasPdf: Boolean(subRow.pdf_filename),
            pptxFilename: String(subRow.pptx_filename ?? ''),
            pptxSize: Number(subRow.pptx_size ?? 0),
            hasPptx: Boolean(subRow.pptx_filename),
            submittedAt: String(subRow.submitted_at),
            updatedAt: String(subRow.updated_at),
          }
        : null;

      let problemStatement = null;
      if (submission?.psId) {
        const psRes = await dbExecute([
          {
            sql: `SELECT id, ps_id, title, description, domain, organization, category, eligibility,
                         attachment_url, attachment_name, release_year, status,
                         published_by_email, published_at, created_at, updated_at
                  FROM problem_statements WHERE ps_id = ?`,
            args: [{ type: 'text', value: submission.psId }],
          },
        ]);
        const psRow = mapRows(psRes[0])[0];
        if (psRow) {
          problemStatement = mapProblemStatementRow(psRow);
        }
      }

      sendJson(res, 200, {
        team: {
          id: Number(teamRow.id),
          teamId: String(teamRow.team_id),
          teamName: String(teamRow.team_name),
          fullName: String(teamRow.full_name),
          gmail: String(teamRow.gmail),
          gender: String(teamRow.gender),
          mobileNumber: String(teamRow.mobile_number),
          registrationType: String(teamRow.registration_type || 'Student'),
          collegeName: String(teamRow.college_name ?? ''),
          courseType: String(teamRow.course_type ?? ''),
          departmentCode: String(teamRow.department_code ?? ''),
          roleDesignation: String(teamRow.role_designation ?? ''),
          organizationName: String(teamRow.organization_name ?? ''),
          participationMode: String(teamRow.participation_mode || 'Offline'),
          teamAttendance: (String(teamRow.team_attendance || 'UNMARKED') as 'UNMARKED' | 'PRESENT' | 'ABSENT'),
          leaderAttendance: (String(teamRow.leader_attendance || 'UNMARKED') as 'UNMARKED' | 'PRESENT' | 'ABSENT'),
          attendanceUpdatedAt: String(teamRow.attendance_updated_at ?? ''),
          attendanceUpdatedBy: String(teamRow.attendance_updated_by ?? ''),
          createdAt: String(teamRow.created_at),
        },
        members,
        submission,
        problemStatement,
      });
      return;
    }

    // Admin / Developer / SPOC: Update team & individual member attendance
    if (
      (req.method === 'PATCH' || req.method === 'POST') &&
      /^\/api\/teams\/[^/]+\/attendance$/.test(pathname)
    ) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Only admins or coordinators can mark attendance.' });
        return;
      }

      const targetTeamId = decodeURIComponent(pathname.split('/')[3] || '').trim();
      const existingRes = await dbExecute([
        {
          sql: `SELECT team_id, team_name, team_attendance, leader_attendance FROM registered_teams WHERE team_id = ?`,
          args: [{ type: 'text', value: targetTeamId }],
        },
      ]);
      const existingTeam = mapRows(existingRes[0])[0];
      if (!existingTeam) {
        sendJson(res, 404, { error: 'Team not found.' });
        return;
      }

      const attSettingRes = await dbExecute([
        {
          sql: `SELECT content_json FROM site_content WHERE key = 'ATTENDANCE_SETTINGS'`,
        },
      ]);
      const attSettingRow = mapRows(attSettingRes[0])[0];
      if (attSettingRow?.content_json) {
        try {
          const parsed = JSON.parse(String(attSettingRow.content_json)) as { status?: string };
          const attStatus = String(parsed.status || 'OPEN').toUpperCase();
          if (attStatus === 'UPCOMING') {
            sendJson(res, 403, {
              error: 'Attendance has not started yet (Upcoming). Open Attendance to mark attendance.',
            });
            return;
          }
          if (attStatus === 'CLOSED') {
            sendJson(res, 403, {
              error: 'Attendance is currently closed. Open Attendance to mark attendance.',
            });
            return;
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      const body = await readBody(req);
      const validStates = new Set(['UNMARKED', 'PRESENT', 'ABSENT']);
      const normalizeAttendance = (val: unknown): 'UNMARKED' | 'PRESENT' | 'ABSENT' | null => {
        if (val === undefined || val === null) return null;
        const s = String(val).trim().toUpperCase();
        return validStates.has(s) ? (s as 'UNMARKED' | 'PRESENT' | 'ABSENT') : null;
      };

      const nextTeamAtt =
        body.teamAttendance !== undefined
          ? normalizeAttendance(body.teamAttendance)
          : (String(existingTeam.team_attendance || 'UNMARKED') as 'UNMARKED' | 'PRESENT' | 'ABSENT');
      const nextLeaderAtt =
        body.leaderAttendance !== undefined
          ? normalizeAttendance(body.leaderAttendance)
          : (String(existingTeam.leader_attendance || 'UNMARKED') as 'UNMARKED' | 'PRESENT' | 'ABSENT');

      if (!nextTeamAtt || !nextLeaderAtt) {
        sendJson(res, 400, { error: 'Invalid attendance status. Use PRESENT, ABSENT, or UNMARKED.' });
        return;
      }

      const memberUpdates: Array<{ memberId: number; attendance: 'UNMARKED' | 'PRESENT' | 'ABSENT' }> = [];
      if (Array.isArray(body.memberAttendances)) {
        for (const item of body.memberAttendances) {
          const memberId = Number(item?.memberId);
          const att = normalizeAttendance(item?.attendance);
          if (!Number.isInteger(memberId) || memberId <= 0 || !att) {
            sendJson(res, 400, { error: 'Invalid member attendance entry.' });
            return;
          }
          memberUpdates.push({ memberId, attendance: att });
        }
      }

      const updatingIndividual =
        body.leaderAttendance !== undefined || memberUpdates.length > 0;
      if (updatingIndividual && nextTeamAtt !== 'PRESENT') {
        sendJson(res, 400, {
          error: 'Individual attendance can only be updated when Team Attendance Status is Team Present.',
        });
        return;
      }

      const now = new Date().toISOString();
      const statements: Array<{
        sql: string;
        args: Array<{ type: 'text' | 'integer'; value: string }>;
      }> = [
        {
          sql: `UPDATE registered_teams
                SET team_attendance = ?,
                    leader_attendance = ?,
                    attendance_updated_at = ?,
                    attendance_updated_by = ?
                WHERE team_id = ?`,
          args: [
            { type: 'text', value: nextTeamAtt },
            { type: 'text', value: nextLeaderAtt },
            { type: 'text', value: now },
            { type: 'text', value: actor.email },
            { type: 'text', value: targetTeamId },
          ],
        },
      ];

      for (const mu of memberUpdates) {
        statements.push({
          sql: `UPDATE team_members SET attendance = ? WHERE id = ? AND team_id = ?`,
          args: [
            { type: 'text', value: mu.attendance },
            { type: 'integer', value: String(mu.memberId) },
            { type: 'text', value: targetTeamId },
          ],
        });
      }

      await dbExecute(statements);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPDATE_TEAM_ATTENDANCE',
        target: targetTeamId,
        details: `Updated attendance for ${String(existingTeam.team_name)} (Team: ${nextTeamAtt}, Leader: ${nextLeaderAtt}${
          memberUpdates.length > 0 ? `, ${memberUpdates.length} member(s)` : ''
        }).`,
      });

      sendJson(res, 200, {
        ok: true,
        teamAttendance: nextTeamAtt,
        leaderAttendance: nextLeaderAtt,
        attendanceUpdatedAt: now,
        attendanceUpdatedBy: actor.email,
      });
      return;
    }

    // Public: List Course Types and Department Codes for Registration
    if (req.method === 'GET' && pathname === '/api/registration-options') {
      const optRes = await dbExecute([
        `SELECT id, kind, value FROM academic_options ORDER BY id ASC`,
      ]);
      const rows = mapRows(optRes[0]);
      const courses = rows
        .filter((r) => r.kind === 'COURSE')
        .map((r) => ({ id: Number(r.id), kind: 'COURSE' as const, value: String(r.value) }));
      const departments = rows
        .filter((r) => r.kind === 'DEPARTMENT')
        .map((r) => ({ id: Number(r.id), kind: 'DEPARTMENT' as const, value: String(r.value) }));
      const teamRoles = rows
        .filter((r) => r.kind === 'TEAM_ROLE')
        .map((r) => ({ id: Number(r.id), kind: 'TEAM_ROLE' as const, value: String(r.value) }));

      sendJson(res, 200, { courses, departments, teamRoles });
      return;
    }

    // Admin/Developer: Add Course Type or Department Code
    if (req.method === 'POST' && pathname === '/api/admin/registration-options') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can manage options.' });
        return;
      }

      const body = await readBody(req);
      const kind = String(body.kind ?? '').trim().toUpperCase();
      const value = String(body.value ?? '').replace(/\s+/g, ' ').trim();
      if (kind !== 'COURSE' && kind !== 'DEPARTMENT' && kind !== 'TEAM_ROLE') {
        sendJson(res, 400, { error: 'Kind must be COURSE, DEPARTMENT, or TEAM_ROLE.' });
        return;
      }
      if (value.length < 2 || value.length > 60) {
        sendJson(res, 400, { error: 'Value must be between 2 and 60 characters.' });
        return;
      }

      const dupRes = await dbExecute([
        {
          sql: `SELECT id FROM academic_options WHERE kind = ? AND LOWER(value) = LOWER(?)`,
          args: [
            { type: 'text', value: kind },
            { type: 'text', value },
          ],
        },
      ]);
      if (mapRows(dupRes[0]).length > 0) {
        sendJson(res, 409, { error: `"${value}" already exists.` });
        return;
      }

      const now = new Date().toISOString();
      await dbExecute([
        {
          sql: `INSERT INTO academic_options (kind, value, created_at) VALUES (?, ?, ?)`,
          args: [
            { type: 'text', value: kind },
            { type: 'text', value },
            { type: 'text', value: now },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'CREATE_REGISTRATION_OPTION',
        target: `${kind}: ${value}`,
        details: `Added ${kind.toLowerCase()} option "${value}".`,
      });

      sendJson(res, 201, { ok: true });
      return;
    }

    // Admin/Developer: Update Course Type or Department Code
    if (req.method === 'PATCH' && /^\/api\/admin\/registration-options\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can manage options.' });
        return;
      }

      const id = Number(pathname.split('/')[4]);
      const targetRes = await dbExecute([
        {
          sql: `SELECT id, kind, value FROM academic_options WHERE id = ?`,
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);
      const target = mapRows(targetRes[0])[0];
      if (!target) {
        sendJson(res, 404, { error: 'Option not found.' });
        return;
      }

      const body = await readBody(req);
      const value = String(body.value ?? '').replace(/\s+/g, ' ').trim();
      if (value.length < 2 || value.length > 60) {
        sendJson(res, 400, { error: 'Value must be between 2 and 60 characters.' });
        return;
      }

      const dupRes = await dbExecute([
        {
          sql: `SELECT id FROM academic_options WHERE kind = ? AND LOWER(value) = LOWER(?) AND id != ?`,
          args: [
            { type: 'text', value: String(target.kind) },
            { type: 'text', value },
            { type: 'integer', value: String(id) },
          ],
        },
      ]);
      if (mapRows(dupRes[0]).length > 0) {
        sendJson(res, 409, { error: `"${value}" already exists.` });
        return;
      }

      await dbExecute([
        {
          sql: `UPDATE academic_options SET value = ? WHERE id = ?`,
          args: [
            { type: 'text', value },
            { type: 'integer', value: String(id) },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPDATE_REGISTRATION_OPTION',
        target: `${target.kind}: ${value}`,
        details: `Updated "${target.value}" to "${value}".`,
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    // Admin/Developer: Delete Course Type or Department Code
    if (req.method === 'DELETE' && /^\/api\/admin\/registration-options\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or ADMIN can manage options.' });
        return;
      }

      const id = Number(pathname.split('/')[4]);
      const targetRes = await dbExecute([
        {
          sql: `SELECT id, kind, value FROM academic_options WHERE id = ?`,
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);
      const target = mapRows(targetRes[0])[0];
      if (!target) {
        sendJson(res, 404, { error: 'Option not found.' });
        return;
      }

      await dbExecute([
        {
          sql: `DELETE FROM academic_options WHERE id = ?`,
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'DELETE_REGISTRATION_OPTION',
        target: `${target.kind}: ${target.value}`,
        details: `Deleted ${String(target.kind).toLowerCase()} option "${target.value}".`,
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    // Public: Get customizable site content (Guidelines / Idea PPT text / SPOC Directory / Implementation Team)
    if (req.method === 'GET' && pathname === '/api/public/site-content') {
      const key = (url.searchParams.get('key') || '').trim().toUpperCase();
      if (
        key !== 'GUIDELINES_PAGE' &&
        key !== 'IDEA_PPT_PAGE' &&
        key !== 'SPOC_DIRECTORY' &&
        key !== 'IMPLEMENTATION_TEAM' &&
        key !== 'HERO_PULSE' &&
        key !== 'REGISTRATION_SETTINGS' &&
        key !== 'ATTENDANCE_SETTINGS'
      ) {
        sendJson(res, 400, { error: 'Invalid content key.' });
        return;
      }
      const resDb = await dbExecute([
        {
          sql: `SELECT content_json, updated_at FROM site_content WHERE key = ?`,
          args: [{ type: 'text', value: key }],
        },
      ]);
      const row = mapRows(resDb[0])[0];
      if (!row) {
        sendJson(res, 200, { found: false });
        return;
      }
      sendJson(res, 200, {
        found: true,
        content: JSON.parse(String(row.content_json)),
        updatedAt: String(row.updated_at),
      });
      return;
    }

    // Admin/Developer: Save customizable site content (Guidelines / Idea PPT text / SPOC Directory / Implementation Team)
    if (req.method === 'POST' && pathname === '/api/admin/site-content') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or CO-ORDINATOR can update page content.' });
        return;
      }

      const body = await readBody(req);
      const key = String(body.key ?? '').trim().toUpperCase();
      if (
        key !== 'GUIDELINES_PAGE' &&
        key !== 'IDEA_PPT_PAGE' &&
        key !== 'SPOC_DIRECTORY' &&
        key !== 'IMPLEMENTATION_TEAM' &&
        key !== 'HERO_PULSE' &&
        key !== 'REGISTRATION_SETTINGS' &&
        key !== 'ATTENDANCE_SETTINGS'
      ) {
        sendJson(res, 400, { error: 'Invalid content key.' });
        return;
      }
      if (key === 'SPOC_DIRECTORY' || key === 'IMPLEMENTATION_TEAM') {
        if (!Array.isArray(body.content)) {
          sendJson(res, 400, { error: 'Directory content must be an array.' });
          return;
        }
      } else if (!body.content || typeof body.content !== 'object') {
        sendJson(res, 400, { error: 'Content object is required.' });
        return;
      }

      const contentJson = JSON.stringify(body.content);
      const now = new Date().toISOString();
      await dbExecute([
        {
          sql: `INSERT INTO site_content (key, content_json, updated_by_email, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                  content_json = excluded.content_json,
                  updated_by_email = excluded.updated_by_email,
                  updated_at = excluded.updated_at`,
          args: [
            { type: 'text', value: key },
            { type: 'text', value: contentJson },
            { type: 'text', value: actor.email },
            { type: 'text', value: now },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPDATE_SITE_CONTENT',
        target: key,
        details: `Updated ${key} text content.`,
      });

      sendJson(res, 200, { ok: true, updatedAt: now });
      return;
    }

    // Certificate Management: Get uploaded PPTX template metadata (Pre-Final & Final)
    if (req.method === 'GET' && pathname === '/api/admin/certificates/templates') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }

      const tplRes = await dbExecute([
        `SELECT key, filename, file_size, uploaded_by_email, updated_at
         FROM official_templates
         WHERE key IN ('CERT_TEMPLATE_PRE_FINAL', 'CERT_TEMPLATE_FINAL')`,
      ]);
      const rows = mapRows(tplRes[0]);
      const mapRow = (k: string) => {
        const r = rows.find((item) => item.key === k);
        return r
          ? {
              found: true,
              filename: String(r.filename),
              fileSize: Number(r.file_size ?? 0),
              uploadedByEmail: String(r.uploaded_by_email ?? ''),
              updatedAt: String(r.updated_at),
            }
          : { found: false };
      };
      sendJson(res, 200, {
        preFinal: mapRow('CERT_TEMPLATE_PRE_FINAL'),
        final: mapRow('CERT_TEMPLATE_FINAL'),
      });
      return;
    }

    // Certificate Management: Upload PPTX template for Pre-Final or Final stage
    if (req.method === 'POST' && pathname === '/api/admin/certificates/templates') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Only DEVELOPER or CO-ORDINATOR can upload templates.' });
        return;
      }

      const body = await readBody(req);
      const stage = String(body.stage || '').trim().toUpperCase();
      if (stage !== 'PRE_FINAL' && stage !== 'FINAL') {
        sendJson(res, 400, { error: 'Stage must be PRE_FINAL or FINAL.' });
        return;
      }

      const validated = validateUploadedFile(body.filename, body.fileData, 'pptx', 15 * 1024 * 1024);
      const cleanBase64 = validated.dataUrl.replace(/^data:[^;]+;base64,/, '');
      const tplKey = stage === 'FINAL' ? 'CERT_TEMPLATE_FINAL' : 'CERT_TEMPLATE_PRE_FINAL';
      const now = new Date().toISOString();

      await dbExecute([
        {
          sql: `INSERT INTO official_templates (key, filename, file_data, file_size, uploaded_by_email, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                  filename = excluded.filename,
                  file_data = excluded.file_data,
                  file_size = excluded.file_size,
                  uploaded_by_email = excluded.uploaded_by_email,
                  updated_at = excluded.updated_at`,
          args: [
            { type: 'text', value: tplKey },
            { type: 'text', value: validated.filename },
            { type: 'text', value: cleanBase64 },
            { type: 'integer', value: String(validated.size) },
            { type: 'text', value: actor.email },
            { type: 'text', value: now },
          ],
        },
      ]);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'UPLOAD_CERT_TEMPLATE',
        target: `${stage}: ${validated.filename}`,
        details: `Uploaded ${stage} certificate PPTX template (${(validated.size / 1024).toFixed(1)} KB).`,
      });

      sendJson(res, 200, {
        ok: true,
        stage,
        filename: validated.filename,
        fileSize: validated.size,
        updatedAt: now,
      });
      return;
    }

    // Certificate Management: Download raw PPTX template (base64) for rendering/download
    if (req.method === 'GET' && pathname === '/api/admin/certificates/templates/download') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }
      const stage = (url.searchParams.get('stage') || '').trim().toUpperCase();
      if (stage !== 'PRE_FINAL' && stage !== 'FINAL') {
        sendJson(res, 400, { error: 'Stage must be PRE_FINAL or FINAL.' });
        return;
      }
      const tplKey = stage === 'FINAL' ? 'CERT_TEMPLATE_FINAL' : 'CERT_TEMPLATE_PRE_FINAL';
      const tplRes = await dbExecute([
        {
          sql: `SELECT filename, file_data FROM official_templates WHERE key = ?`,
          args: [{ type: 'text', value: tplKey }],
        },
      ]);
      const row = mapRows(tplRes[0])[0];
      if (!row) {
        sendJson(res, 404, { error: 'Certificate PPTX template not uploaded for this stage yet.' });
        return;
      }
      sendJson(res, 200, {
        filename: String(row.filename),
        fileData: String(row.file_data),
      });
      return;
    }

    // Certificate Management: Delete PPTX template
    if (req.method === 'DELETE' && pathname === '/api/admin/certificates/templates') {
      const actor = await authenticateRequest(req);
      if (!actor || !isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Developer or Co-ordinator access required.' });
        return;
      }
      const stage = (url.searchParams.get('stage') || '').trim().toUpperCase();
      if (stage !== 'PRE_FINAL' && stage !== 'FINAL') {
        sendJson(res, 400, { error: 'Stage must be PRE_FINAL or FINAL.' });
        return;
      }
      const tplKey = stage === 'FINAL' ? 'CERT_TEMPLATE_FINAL' : 'CERT_TEMPLATE_PRE_FINAL';
      await dbExecute([
        {
          sql: `DELETE FROM official_templates WHERE key = ?`,
          args: [{ type: 'text', value: tplKey }],
        },
      ]);
      sendJson(res, 200, { ok: true });
      return;
    }

    // Certificate Management: List eligible participants for a stage
    if (req.method === 'GET' && pathname === '/api/admin/certificates/eligible') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }
      const stage = (url.searchParams.get('stage') || 'PRE_FINAL').trim().toUpperCase();
      if (stage !== 'PRE_FINAL' && stage !== 'FINAL') {
        sendJson(res, 400, { error: 'Stage must be PRE_FINAL or FINAL.' });
        return;
      }

      const [teamsRes, membersRes, certsRes] = await dbExecute([
        `SELECT team_id, team_name, full_name, gmail, participation_mode,
                team_attendance, leader_attendance, is_shortlisted
         FROM registered_teams ORDER BY id ASC`,
        `SELECT id, team_id, full_name, email, role_in_team, attendance
         FROM team_members ORDER BY team_id ASC, id ASC`,
        {
          sql: `SELECT certificate_id, participant_key, issued_at
                FROM certificates WHERE stage = ?`,
          args: [{ type: 'text', value: stage }],
        },
      ]);

      const certByParticipant = new Map<string, { certificateId: string; issuedAt: string }>();
      for (const c of mapRows(certsRes)) {
        certByParticipant.set(String(c.participant_key), {
          certificateId: String(c.certificate_id),
          issuedAt: String(c.issued_at),
        });
      }

      const membersByTeam = new Map<string, Array<Record<string, string | number | null>>>();
      for (const m of mapRows(membersRes)) {
        const tid = String(m.team_id);
        const list = membersByTeam.get(tid) || [];
        list.push(m);
        membersByTeam.set(tid, list);
      }

      const participants: Array<{
        participantKey: string;
        teamId: string;
        teamName: string;
        participantName: string;
        participantEmail: string;
        participantRole: string;
        mode: string;
        status: 'Eligible';
        hasCertificate: boolean;
        certificateId: string;
        issuedAt: string;
      }> = [];

      for (const t of mapRows(teamsRes)) {
        const tid = String(t.team_id);
        const teamPresent = String(t.team_attendance || 'UNMARKED').toUpperCase() === 'PRESENT';
        const isShortlisted = Boolean(Number(t.is_shortlisted ?? 0));
        const teamEligible = stage === 'FINAL' ? teamPresent && isShortlisted : teamPresent;
        if (!teamEligible) continue;

        const mode = String(t.participation_mode || 'Offline');
        if (String(t.leader_attendance || 'UNMARKED').toUpperCase() === 'PRESENT') {
          const key = `LEADER:${tid}`;
          const cert = certByParticipant.get(key);
          participants.push({
            participantKey: key,
            teamId: tid,
            teamName: String(t.team_name),
            participantName: String(t.full_name),
            participantEmail: String(t.gmail || ''),
            participantRole: 'Team Leader',
            mode,
            status: 'Eligible',
            hasCertificate: Boolean(cert),
            certificateId: cert?.certificateId || '',
            issuedAt: cert?.issuedAt || '',
          });
        }

        for (const m of membersByTeam.get(tid) || []) {
          if (String(m.attendance || 'UNMARKED').toUpperCase() !== 'PRESENT') continue;
          const key = `MEMBER:${Number(m.id)}`;
          const cert = certByParticipant.get(key);
          participants.push({
            participantKey: key,
            teamId: tid,
            teamName: String(t.team_name),
            participantName: String(m.full_name),
            participantEmail: String(m.email || ''),
            participantRole: String(m.role_in_team || 'Member'),
            mode,
            status: 'Eligible',
            hasCertificate: Boolean(cert),
            certificateId: cert?.certificateId || '',
            issuedAt: cert?.issuedAt || '',
          });
        }
      }

      sendJson(res, 200, { stage, participants });
      return;
    }

    // Certificate Management: Allocate unique Certificate IDs for eligible participants
    if (req.method === 'POST' && pathname === '/api/admin/certificates/allocate-ids') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }

      const body = await readBody(req);
      const stage = String(body.stage || '').trim().toUpperCase();
      if (stage !== 'PRE_FINAL' && stage !== 'FINAL') {
        sendJson(res, 400, { error: 'Stage must be PRE_FINAL or FINAL.' });
        return;
      }
      const rawKeys = Array.isArray(body.participantKeys) ? body.participantKeys : [];
      const participantKeys = Array.from(
        new Set(rawKeys.map((k) => String(k || '').trim()).filter(Boolean))
      );
      if (participantKeys.length === 0) {
        sendJson(res, 400, { error: 'Please select at least one eligible participant.' });
        return;
      }

      const [teamsRes, membersRes, existingCertsRes] = await dbExecute([
        `SELECT team_id, team_name, full_name, gmail, team_attendance, leader_attendance, is_shortlisted
         FROM registered_teams`,
        `SELECT id, team_id, full_name, email, role_in_team, attendance FROM team_members`,
        {
          sql: `SELECT participant_key, certificate_id FROM certificates WHERE stage = ?`,
          args: [{ type: 'text', value: stage }],
        },
      ]);

      const teamMap = new Map(mapRows(teamsRes).map((t) => [String(t.team_id), t]));
      const memberMap = new Map(mapRows(membersRes).map((m) => [Number(m.id), m]));
      const existingMap = new Map(
        mapRows(existingCertsRes).map((c) => [String(c.participant_key), String(c.certificate_id)])
      );

      const prefix = stage === 'FINAL' ? 'TH2K26-FN-' : 'TH2K26-PF-';
      const usedCertIds = new Set(existingMap.values());
      const saltAlphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
      const certSecret = process.env.SESSION_SECRET || 'TH2K26-CERT-SALT';
      const generateSaltedCertId = (participantKey: string): string => {
        for (let attempt = 0; attempt < 20; attempt++) {
          const nonce = crypto.randomBytes(8).toString('hex');
          const digest = crypto
            .createHmac('sha256', certSecret)
            .update(`${stage}:${participantKey}:${nonce}:${Date.now()}`)
            .digest();
          let code = '';
          for (let i = 0; i < 8; i++) {
            code += saltAlphabet[digest[i] % saltAlphabet.length];
          }
          const candidate = `${prefix}${code}`;
          if (!usedCertIds.has(candidate)) {
            usedCertIds.add(candidate);
            return candidate;
          }
        }
        const fallback = `${prefix}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        usedCertIds.add(fallback);
        return fallback;
      };

      const allocations: Array<{
        participantKey: string;
        certificateId: string;
        teamId: string;
        teamName: string;
        participantName: string;
        participantEmail: string;
        participantRole: string;
      }> = [];

      for (const pKey of participantKeys) {
        let teamId = '';
        let participantName = '';
        let participantEmail = '';
        let participantRole = 'Member';
        let individualPresent = false;

        if (pKey.startsWith('LEADER:')) {
          teamId = pKey.slice('LEADER:'.length);
          const t = teamMap.get(teamId);
          if (!t) {
            sendJson(res, 400, { error: `Participant not found for ${pKey}.` });
            return;
          }
          participantName = String(t.full_name);
          participantEmail = String(t.gmail || '');
          participantRole = 'Team Leader';
          individualPresent = String(t.leader_attendance || 'UNMARKED').toUpperCase() === 'PRESENT';
        } else if (pKey.startsWith('MEMBER:')) {
          const memberId = Number(pKey.slice('MEMBER:'.length));
          const m = memberMap.get(memberId);
          if (!m) {
            sendJson(res, 400, { error: `Participant not found for ${pKey}.` });
            return;
          }
          teamId = String(m.team_id);
          participantName = String(m.full_name);
          participantEmail = String(m.email || '');
          participantRole = String(m.role_in_team || 'Member');
          individualPresent = String(m.attendance || 'UNMARKED').toUpperCase() === 'PRESENT';
        } else {
          sendJson(res, 400, { error: `Invalid participant key: ${pKey}` });
          return;
        }

        const team = teamMap.get(teamId);
        const teamPresent = team && String(team.team_attendance || 'UNMARKED').toUpperCase() === 'PRESENT';
        const isShortlisted = team && Boolean(Number(team.is_shortlisted ?? 0));
        const eligible =
          Boolean(team) &&
          teamPresent &&
          individualPresent &&
          (stage === 'FINAL' ? isShortlisted : true);

        if (!eligible) {
          sendJson(res, 400, {
            error: `Participant ${participantName} (${teamId}) is not Eligible for ${stage} certificates.`,
          });
          return;
        }

        let certificateId = existingMap.get(pKey) || '';
        if (!certificateId) {
          certificateId = generateSaltedCertId(pKey);
        }

        allocations.push({
          participantKey: pKey,
          certificateId,
          teamId,
          teamName: String(team?.team_name || ''),
          participantName,
          participantEmail,
          participantRole,
        });
      }

      sendJson(res, 200, { stage, allocations });
      return;
    }

    // Certificate Management: Publish generated certificates
    if (req.method === 'POST' && pathname === '/api/admin/certificates/publish') {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }
      if (!isAdminOrDev(actor.role) && actor.role !== 'SPOC') {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }

      const body = await readBody(req);
      const stage = String(body.stage || '').trim().toUpperCase();
      if (stage !== 'PRE_FINAL' && stage !== 'FINAL') {
        sendJson(res, 400, { error: 'Stage must be PRE_FINAL or FINAL.' });
        return;
      }
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        sendJson(res, 400, { error: 'No generated certificates provided.' });
        return;
      }

      const now = new Date().toISOString();
      const statements = items.map((item: Record<string, unknown>) => ({
        sql: `INSERT INTO certificates (
                certificate_id, stage, team_id, team_name, participant_key,
                participant_name, participant_email, participant_role, image_data,
                status, issued_by_email, issued_at
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED', ?, ?)
              ON CONFLICT(stage, participant_key) DO UPDATE SET
                certificate_id = excluded.certificate_id,
                team_name = excluded.team_name,
                participant_name = excluded.participant_name,
                participant_email = excluded.participant_email,
                participant_role = excluded.participant_role,
                image_data = excluded.image_data,
                status = 'PUBLISHED',
                issued_by_email = excluded.issued_by_email,
                issued_at = excluded.issued_at`,
        args: [
          { type: 'text' as const, value: String(item.certificateId || '') },
          { type: 'text' as const, value: stage },
          { type: 'text' as const, value: String(item.teamId || '') },
          { type: 'text' as const, value: String(item.teamName || '') },
          { type: 'text' as const, value: String(item.participantKey || '') },
          { type: 'text' as const, value: String(item.participantName || '') },
          { type: 'text' as const, value: String(item.participantEmail || '') },
          { type: 'text' as const, value: String(item.participantRole || 'Member') },
          { type: 'text' as const, value: String(item.imageData || '') },
          { type: 'text' as const, value: actor.email },
          { type: 'text' as const, value: now },
        ],
      }));

      await dbExecute(statements);

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'PUBLISH_CERTIFICATES',
        target: stage,
        details: `Generated and published ${items.length} ${stage} certificate(s).`,
      });

      sendJson(res, 200, { ok: true, count: items.length, issuedAt: now });
      return;
    }

    // Student Dashboard: Get published certificates for the signed-in team only
    if (req.method === 'GET' && pathname === '/api/team/certificates') {
      const actor = await authenticateRequest(req);
      if (!actor || actor.role !== 'TEAM_LEADER' || !actor.teamId) {
        sendJson(res, 403, { error: 'Forbidden: Student Team Leader access required.' });
        return;
      }

      const resDb = await dbExecute([
        {
          sql: `SELECT certificate_id, stage, team_id, team_name, participant_key,
                       participant_name, participant_email, participant_role, image_data, issued_at
                FROM certificates
                WHERE team_id = ? AND status = 'PUBLISHED'
                ORDER BY issued_at DESC, id DESC`,
          args: [{ type: 'text', value: actor.teamId }],
        },
      ]);

      const certificates = mapRows(resDb[0]).map((r) => ({
        certificateId: String(r.certificate_id),
        stage: String(r.stage) as 'PRE_FINAL' | 'FINAL',
        teamId: String(r.team_id),
        teamName: String(r.team_name),
        participantKey: String(r.participant_key),
        participantName: String(r.participant_name),
        participantEmail: String(r.participant_email ?? ''),
        participantRole: String(r.participant_role ?? 'Member'),
        imageData: String(r.image_data),
        issuedAt: String(r.issued_at),
      }));

      sendJson(res, 200, { certificates });
      return;
    }

    // Download personalized certificate as edited PPTX or PDF (preserving template design & layout)
    if (
      req.method === 'GET' &&
      (pathname === '/api/certificates/download-pptx' ||
        pathname === '/api/certificates/download-pdf')
    ) {
      const actor = await authenticateRequest(req);
      if (!actor) {
        sendJson(res, 401, { error: 'Unauthorized: Please sign in.' });
        return;
      }

      const certificateId = String(url.searchParams.get('certificateId') || '').trim();
      if (!certificateId) {
        sendJson(res, 400, { error: 'certificateId is required.' });
        return;
      }

      const certRes = await dbExecute([
        {
          sql: `SELECT certificate_id, stage, team_id, participant_name, status
                FROM certificates
                WHERE certificate_id = ?
                LIMIT 1`,
          args: [{ type: 'text', value: certificateId }],
        },
      ]);
      const certRow = mapRows(certRes[0])[0];
      if (!certRow) {
        sendJson(res, 404, { error: 'Certificate not found.' });
        return;
      }

      const isAdmin = isAdminOrDev(actor.role) || actor.role === 'SPOC';
      const isOwningTeam =
        actor.role === 'TEAM_LEADER' &&
        actor.teamId &&
        String(certRow.team_id) === actor.teamId &&
        String(certRow.status) === 'PUBLISHED';

      if (!isAdmin && !isOwningTeam) {
        sendJson(res, 403, { error: 'Forbidden: You do not have access to this certificate.' });
        return;
      }

      const stage = String(certRow.stage);
      const tplKey = stage === 'FINAL' ? 'CERT_TEMPLATE_FINAL' : 'CERT_TEMPLATE_PRE_FINAL';
      const tplRes = await dbExecute([
        {
          sql: `SELECT file_data, filename
                FROM official_templates
                WHERE key = ?
                LIMIT 1`,
          args: [{ type: 'text', value: tplKey }],
        },
      ]);
      const tplRow = mapRows(tplRes[0])[0];
      if (!tplRow || !tplRow.file_data) {
        sendJson(res, 404, {
          error: `No PPTX template uploaded for ${stage === 'FINAL' ? 'Final Round' : 'Pre-Final Round'}.`,
        });
        return;
      }

      const rawBase64 = String(tplRow.file_data).replace(/^data:[^;]+;base64,/, '');
      const tplBuffer = Buffer.from(rawBase64, 'base64');
      const editedBuffer = editPptxPlaceholders(
        tplBuffer,
        String(certRow.participant_name).toUpperCase(),
        String(certRow.certificate_id)
      );

      if (pathname === '/api/certificates/download-pdf') {
        const pdfBuffer = await convertPptxToPdfIfAvailable(editedBuffer);
        if (pdfBuffer) {
          const safePdfName = sanitizeDownloadFilename(
            `${String(certRow.certificate_id)}.pdf`,
            'certificate.pdf'
          );
          res.writeHead(200, {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${safePdfName}"`,
            'Content-Length': String(pdfBuffer.length),
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
          });
          res.end(pdfBuffer);
          return;
        }

        // Server has no LibreOffice binary; return edited PPTX bytes for client-side PPTX-to-PDF conversion
        res.writeHead(200, {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'X-Pptx-Fallback': '1',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Allow-Methods': 'GET, OPTIONS',
          'Access-Control-Expose-Headers': 'X-Pptx-Fallback, Content-Type',
          'Content-Length': String(editedBuffer.length),
        });
        res.end(editedBuffer);
        return;
      }

      const safeFilename = sanitizeDownloadFilename(
        `${String(certRow.certificate_id)}.pptx`,
        'certificate.pptx'
      );
      res.writeHead(200, {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Content-Length': String(editedBuffer.length),
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
      });
      res.end(editedBuffer);
      return;
    }

    // Public: Submit "Send an Inquiry" form from Contact section
    if (req.method === 'POST' && pathname === '/api/public/inquiries') {
      const body = await readBody(req);
      const name = requireString(body.name, 'Full Name', { min: 2, max: 120 });
      const email = requireEmail(body.email, 'Institutional Email');
      const senderRole = optionalString(body.role, 'Role', { max: 80 }) || 'Student Participant / Team Leader';
      const topic = requireString(body.topic, 'Inquiry Topic', { min: 2, max: 100 });
      const message = requireString(body.message, 'Message', { min: 5, max: 3000 });

      const now = new Date().toISOString();
      const randomRef = Math.floor(1000 + Math.random() * 9000);
      const ticketId = `TCEK-2026-${randomRef}`;

      await dbExecute([
        {
          sql: `INSERT INTO inquiries (ticket_id, name, email, sender_role, topic, message, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'OPEN', ?)`,
          args: [
            { type: 'text', value: ticketId },
            { type: 'text', value: name },
            { type: 'text', value: email },
            { type: 'text', value: senderRole },
            { type: 'text', value: topic },
            { type: 'text', value: message },
            { type: 'text', value: now },
          ],
        },
      ]);

      sendJson(res, 201, { ok: true, ticketId, createdAt: now });
      return;
    }

    // Admin/SPOC: List inquiries
    if (req.method === 'GET' && pathname === '/api/admin/inquiries') {
      const actor = await authenticateRequest(req);
      if (!actor || !canViewCoordinators(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Insufficient permissions.' });
        return;
      }

      const resDb = await dbExecute([
        `SELECT id, ticket_id, name, email, sender_role, topic, message, status, created_at
         FROM inquiries ORDER BY id DESC LIMIT 200`,
      ]);
      const inquiries = mapRows(resDb[0]).map((r) => ({
        id: Number(r.id),
        ticketId: String(r.ticket_id),
        name: String(r.name),
        email: String(r.email),
        senderRole: String(r.sender_role ?? ''),
        topic: String(r.topic),
        message: String(r.message),
        status: String(r.status || 'OPEN') as 'OPEN' | 'RESOLVED',
        createdAt: String(r.created_at),
      }));
      sendJson(res, 200, { inquiries });
      return;
    }

    // Admin/Co-ordinator: Update inquiry status (OPEN / RESOLVED)
    if (req.method === 'PATCH' && /^\/api\/admin\/inquiries\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor || !isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Co-ordinator or Developer access required.' });
        return;
      }

      const id = Number(pathname.split('/')[4]);
      const body = await readBody(req);
      const nextStatus = requireString(body.status, 'Status', { min: 4, max: 16 }).toUpperCase();
      if (nextStatus !== 'OPEN' && nextStatus !== 'RESOLVED') {
        sendJson(res, 400, { error: 'Status must be OPEN or RESOLVED.' });
        return;
      }

      await dbExecute([
        {
          sql: `UPDATE inquiries SET status = ? WHERE id = ?`,
          args: [
            { type: 'text', value: nextStatus },
            { type: 'integer', value: String(id) },
          ],
        },
      ]);
      sendJson(res, 200, { ok: true });
      return;
    }

    // Admin/Co-ordinator: Delete inquiry
    if (req.method === 'DELETE' && /^\/api\/admin\/inquiries\/\d+$/.test(pathname)) {
      const actor = await authenticateRequest(req);
      if (!actor || !isAdminOrDev(actor.role)) {
        sendJson(res, 403, { error: 'Forbidden: Co-ordinator or Developer access required.' });
        return;
      }

      const id = Number(pathname.split('/')[4]);
      await dbExecute([
        {
          sql: `DELETE FROM inquiries WHERE id = ?`,
          args: [{ type: 'integer', value: String(id) }],
        },
      ]);
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    if (err instanceof HttpError) {
      sendJson(res, err.statusCode, { error: err.message });
      return;
    }
    console.error('[API Error]', { method: req.method, pathname, err });
    sendJson(res, 500, { error: 'An unexpected internal error occurred. Please try again later.' });
  }
});

ensureSchema()
  .then(() => seedProtectedDeveloper())
  .then(() => {
    server.listen(PORT, () => {
      console.log(`TRINITY HACK RBAC API (TypeScript) running at http://localhost:${PORT}`);
    });
  })
  .catch((err: unknown) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
