export type UserRole =
  | 'DEVELOPER'
  | 'CO-ORDINATOR'
  | 'SPOC'
  | 'TEAM_LEADER'
  | 'OPERATOR';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  mobileNumber?: string;
  gender?: string;
  department?: string;
  isProtected: boolean;
  status?: string;
  createdAt?: string;
  teamId?: string;
  teamName?: string;
  dashboardToken?: string;
}

export interface RegisteredTeam {
  id: number;
  teamId: string;
  teamName: string;
  fullName: string;
  gmail: string;
  gender: 'Male' | 'Female' | 'Other';
  mobileNumber: string;
  registrationType?: 'Student' | 'Other';
  collegeName?: string;
  courseType?: string;
  departmentCode?: string;
  roleDesignation?: string;
  organizationName?: string;
  participationMode?: 'Offline' | 'Online';
  teamAttendance?: 'UNMARKED' | 'PRESENT' | 'ABSENT';
  leaderAttendance?: 'UNMARKED' | 'PRESENT' | 'ABSENT';
  attendanceUpdatedAt?: string;
  attendanceUpdatedBy?: string;
  isShortlisted?: boolean;
  shortlistedAt?: string;
  shortlistedBy?: string;
  shortlistRound?: string;
  memberCount?: number;
  memberPresentCount?: number;
  memberAbsentCount?: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

const TOKEN_STORAGE_KEY = 'trinity_hack_auth_token';

function parseApiBaseUrls(): string[] {
  const rawList = String(import.meta.env.VITE_API_BASE_URLS || '').trim();
  const single = String(import.meta.env.VITE_API_BASE_URL || '').trim();
  const combined = [...(rawList ? rawList.split(',') : []), ...(single ? [single] : [])]
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return Array.from(new Set(combined));
}

export const API_BASE_URLS: readonly string[] = parseApiBaseUrls();
export const API_BASE_URL = API_BASE_URLS[0] || '';

interface ServerMetrics {
  cooldownUntil: number;
  consecutiveFailures: number;
  ewmaLatencyMs: number | null;
  inFlight: number;
}

const serverMetrics = new Map<string, ServerMetrics>();
let roundRobinCursor = 0;

function getMetrics(baseUrl: string): ServerMetrics {
  let m = serverMetrics.get(baseUrl);
  if (!m) {
    m = { cooldownUntil: 0, consecutiveFailures: 0, ewmaLatencyMs: null, inFlight: 0 };
    serverMetrics.set(baseUrl, m);
  }
  return m;
}

function getOrderedCandidateUrls(): string[] {
  if (API_BASE_URLS.length <= 1) {
    return API_BASE_URLS.length === 1 ? [API_BASE_URLS[0]] : [''];
  }

  const now = Date.now();
  const count = API_BASE_URLS.length;
  const start = roundRobinCursor % count;
  roundRobinCursor = (roundRobinCursor + 1) % count;

  const rotated: string[] = [];
  for (let i = 0; i < count; i++) {
    rotated.push(API_BASE_URLS[(start + i) % count]);
  }

  const healthy: string[] = [];
  const coolingDown: string[] = [];
  for (const url of rotated) {
    if (getMetrics(url).cooldownUntil <= now) {
      healthy.push(url);
    } else {
      coolingDown.push(url);
    }
  }

  // Balance load across healthy instances: prefer fewer in-flight requests,
  // while preserving round-robin fairness when in-flight counts are equal.
  healthy.sort((a, b) => {
    const ma = getMetrics(a);
    const mb = getMetrics(b);
    if (ma.inFlight !== mb.inFlight) return ma.inFlight - mb.inFlight;
    if (ma.ewmaLatencyMs !== null && mb.ewmaLatencyMs !== null) {
      const diff = ma.ewmaLatencyMs - mb.ewmaLatencyMs;
      if (Math.abs(diff) > 150) return diff;
    }
    return 0;
  });

  coolingDown.sort((a, b) => getMetrics(a).cooldownUntil - getMetrics(b).cooldownUntil);
  return [...healthy, ...coolingDown];
}

function recordServerSuccess(baseUrl: string, latencyMs: number): void {
  if (!baseUrl) return;
  const m = getMetrics(baseUrl);
  m.cooldownUntil = 0;
  m.consecutiveFailures = 0;
  m.ewmaLatencyMs =
    m.ewmaLatencyMs === null ? latencyMs : m.ewmaLatencyMs * 0.7 + latencyMs * 0.3;
}

function recordServerFailure(baseUrl: string): void {
  if (!baseUrl) return;
  const m = getMetrics(baseUrl);
  m.consecutiveFailures += 1;
  const backoffMs = Math.min(60000, 15000 * m.consecutiveFailures);
  m.cooldownUntil = Date.now() + backoffMs;
}

export function apiUrl(path: string, baseUrl: string = API_BASE_URL): string {
  if (!baseUrl) return path;
  return `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function warmUpApiServers(): Promise<void> {
  if (API_BASE_URLS.length === 0) return;
  await Promise.allSettled(
    API_BASE_URLS.map(async (baseUrl) => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 12000);
      const started = performance.now();
      try {
        const res = await fetch(`${baseUrl}/api/health`, {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store',
        });
        if (res.ok) {
          recordServerSuccess(baseUrl, performance.now() - started);
        } else {
          recordServerFailure(baseUrl);
        }
      } catch {
        recordServerFailure(baseUrl);
      } finally {
        window.clearTimeout(timeoutId);
      }
    }),
  );
}

export function getApiLoadBalancerStatus(): Array<{
  url: string;
  healthy: boolean;
  ewmaLatencyMs: number | null;
  inFlight: number;
  consecutiveFailures: number;
}> {
  const now = Date.now();
  return API_BASE_URLS.map((url) => {
    const m = getMetrics(url);
    return {
      url,
      healthy: m.cooldownUntil <= now,
      ewmaLatencyMs: m.ewmaLatencyMs === null ? null : Math.round(m.ewmaLatencyMs),
      inFlight: m.inFlight,
      consecutiveFailures: m.consecutiveFailures,
    };
  });
}

export function getAuthToken(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string): void {
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAuthToken(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function fetchWithLoadBalancer(
  path: string,
  options: RequestInit = {},
  timeoutMs = 25000,
): Promise<Response> {
  const candidates = getOrderedCandidateUrls();
  let lastError: unknown = null;

  for (let i = 0; i < candidates.length; i++) {
    const baseUrl = candidates[i];
    const hasFallback = i < candidates.length - 1;
    const metrics = baseUrl ? getMetrics(baseUrl) : null;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
    const started = performance.now();
    if (metrics) metrics.inFlight += 1;

    try {
      const res = await fetch(apiUrl(path, baseUrl), {
        ...options,
        signal: options.signal ?? controller.signal,
      });

      // Failover on upstream gateway/cold-start errors if another instance is available
      if (hasFallback && (res.status === 502 || res.status === 503 || res.status === 504)) {
        recordServerFailure(baseUrl);
        continue;
      }

      recordServerSuccess(baseUrl, performance.now() - started);
      return res;
    } catch (err) {
      lastError = err;
      recordServerFailure(baseUrl);
      if (hasFallback && !(options.signal?.aborted)) {
        continue;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Request timed out. Please check your connection and try again.');
      }
      throw err;
    } finally {
      if (metrics) metrics.inFlight = Math.max(0, metrics.inFlight - 1);
      window.clearTimeout(timeoutId);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to reach backend servers. Please try again.');
}

const publicReadCache = new Map<string, { data: unknown; expiresAt: number }>();
const publicInflightReads = new Map<string, Promise<unknown>>();

function isCacheablePublicGet(path: string, method?: string): boolean {
  const m = (method || 'GET').toUpperCase();
  return (
    m === 'GET' &&
    (path.startsWith('/api/public/site-content') ||
      path.startsWith('/api/problem-statements') ||
      path.startsWith('/api/registration-options') ||
      path.startsWith('/api/public/idea-ppt') ||
      path.startsWith('/api/public/guidelines'))
  );
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (isCacheablePublicGet(path, options.method)) {
    const cached = publicReadCache.get(path);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as T;
    }
    const active = publicInflightReads.get(path);
    if (active) {
      return active as Promise<T>;
    }
  }

  const execute = async (): Promise<T> => {
    const token = getAuthToken();
    const headers = new Headers(options.headers || {});
    if (!headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const res = await fetchWithLoadBalancer(path, { ...options, headers });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(
        (payload as { error?: string }).error || `Request failed (${res.status})`,
      ) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    if (isCacheablePublicGet(path, options.method)) {
      publicReadCache.set(path, { data: payload, expiresAt: Date.now() + 15000 });
    }
    return payload as T;
  };

  if (isCacheablePublicGet(path, options.method)) {
    const promise = execute().finally(() => {
      publicInflightReads.delete(path);
    });
    publicInflightReads.set(path, promise);
    return promise;
  }

  return execute();
}

export async function registerTeam(input: {
  teamName: string;
  fullName: string;
  gmail: string;
  gender: string;
  mobileNumber: string;
  password: string;
  registrationType: 'Student' | 'Other';
  collegeName?: string;
  courseType?: string;
  departmentCode?: string;
  roleDesignation?: string;
  organizationName?: string;
  participationMode?: 'Offline' | 'Online';
}): Promise<{ teamId: string }> {
  return apiFetch<{ teamId: string }>('/api/teams', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchTeams(): Promise<RegisteredTeam[]> {
  const data = await apiFetch<{ teams: RegisteredTeam[] }>('/api/teams');
  return data.teams;
}

export async function deleteTeam(teamId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/teams/${encodeURIComponent(teamId)}`, {
    method: 'DELETE',
  });
}

export async function loginWithBackend(
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function loginTeamLeader(
  gmail: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/team-login', {
    method: 'POST',
    body: JSON.stringify({ gmail, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const data = await apiFetch<{ user: AuthUser }>('/api/auth/me');
    return data.user;
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 401 || status === 403) {
      clearAuthToken();
    }
    return null;
  }
}

export async function verifyDashboardUrlToken(dashboardToken: string): Promise<boolean> {
  const token = getAuthToken();
  if (!token || !dashboardToken) return false;
  try {
    const res = await apiFetch<{ valid?: boolean }>('/api/auth/verify-dashboard-url', {
      method: 'POST',
      body: JSON.stringify({ token: dashboardToken }),
    });
    return Boolean(res.valid);
  } catch {
    return false;
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function fetchAdminUsers(): Promise<AuthUser[]> {
  const data = await apiFetch<{ users: AuthUser[] }>('/api/admin/users');
  return data.users;
}

export async function createAdminUser(input: {
  name: string;
  email: string;
  password: string;
  role: 'CO-ORDINATOR' | 'SPOC' | 'OPERATOR';
  mobileNumber?: string;
  gender?: string;
  department?: string;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminUser(
  userId: number,
  input: {
    name: string;
    email: string;
    role: 'CO-ORDINATOR' | 'SPOC' | 'OPERATOR';
    mobileNumber?: string;
    gender?: string;
    department?: string;
    password?: string;
  }
): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function updateAdminUserRole(
  userId: number,
  role: 'CO-ORDINATOR' | 'SPOC' | 'OPERATOR'
): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function deleteAdminUser(userId: number): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/users/${userId}`, {
    method: 'DELETE',
  });
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  const data = await apiFetch<{ logs: AuditLogEntry[] }>('/api/admin/audit-logs');
  return data.logs;
}

export type ProblemStatementStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type ProblemStatementCategory = 'Software' | 'Hardware' | 'Interdisciplinary';

export interface ProblemStatementRecord {
  id: number;
  psId: string;
  title: string;
  description: string;
  domain: string;
  organization: string;
  category: ProblemStatementCategory;
  eligibility: string;
  attachmentUrl: string;
  attachmentName: string;
  releaseYear: number;
  status: ProblemStatementStatus;
  publishedByEmail: string;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProblemStatementInput {
  psId: string;
  title: string;
  description: string;
  domain: string;
  organization: string;
  category: ProblemStatementCategory;
  eligibility: string;
  attachmentUrl: string;
  attachmentName: string;
  status: ProblemStatementStatus;
}

export interface PublicProblemStatementsResponse {
  items: ProblemStatementRecord[];
  total: number;
  domains: string[];
  categories: string[];
}

export interface AdminProblemStatementsResponse {
  items: ProblemStatementRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats: {
    total: number;
    published: number;
    draft: number;
    archived: number;
  };
  domains: string[];
  organizations: string[];
}

export async function fetchPublicProblemStatements(params?: {
  search?: string;
  domain?: string;
  category?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<PublicProblemStatementsResponse> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.domain && params.domain !== 'All') qs.set('domain', params.domain);
  if (params?.category && params.category !== 'All') qs.set('category', params.category);
  if (params?.sortBy) qs.set('sortBy', params.sortBy);
  if (params?.sortOrder) qs.set('sortOrder', params.sortOrder);
  const query = qs.toString();
  return apiFetch<PublicProblemStatementsResponse>(
    `/api/problem-statements${query ? `?${query}` : ''}`
  );
}

export async function fetchAdminProblemStatements(params: {
  search?: string;
  domain?: string;
  category?: string;
  status?: 'ALL' | ProblemStatementStatus;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}): Promise<AdminProblemStatementsResponse> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.domain && params.domain !== 'All') qs.set('domain', params.domain);
  if (params.category && params.category !== 'All') qs.set('category', params.category);
  if (params.status && params.status !== 'ALL') qs.set('status', params.status);
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.sortOrder) qs.set('sortOrder', params.sortOrder);
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  return apiFetch<AdminProblemStatementsResponse>(
    `/api/admin/problem-statements?${qs.toString()}`
  );
}

export async function fetchNextProblemStatementId(): Promise<string> {
  const data = await apiFetch<{ nextId: string }>('/api/admin/problem-statements/next-id');
  return data.nextId;
}

export async function createProblemStatement(
  input: ProblemStatementInput
): Promise<{ ok: boolean; psId: string }> {
  return apiFetch<{ ok: boolean; psId: string }>('/api/admin/problem-statements', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateProblemStatement(
  id: number,
  input: ProblemStatementInput
): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/problem-statements/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function toggleProblemStatementStatus(
  id: number,
  status: ProblemStatementStatus
): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/problem-statements/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function bulkPublishProblemStatements(
  ids: number[]
): Promise<{ ok: boolean; publishedCount: number; psIds: string[] }> {
  return apiFetch<{ ok: boolean; publishedCount: number; psIds: string[] }>(
    '/api/admin/problem-statements/bulk-publish',
    {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }
  );
}

export async function bulkImportProblemStatements(
  items: ProblemStatementInput[]
): Promise<{ ok: boolean; importedCount: number; psIds: string[] }> {
  return apiFetch<{ ok: boolean; importedCount: number; psIds: string[] }>(
    '/api/admin/problem-statements/bulk-import',
    {
      method: 'POST',
      body: JSON.stringify({ items }),
    }
  );
}

export async function deleteProblemStatement(id: number): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/problem-statements/${id}`, {
    method: 'DELETE',
  });
}

export type AttendanceStatus = 'UNMARKED' | 'PRESENT' | 'ABSENT';

export interface TeamMemberRecord {
  id: number;
  teamId: string;
  fullName: string;
  rollNumber: string;
  email: string;
  phone: string;
  department: string;
  roleInTeam: string;
  attendance?: AttendanceStatus;
  createdAt: string;
}

export interface ProjectSubmissionRecord {
  id: number;
  teamId: string;
  psId: string;
  psTitle: string;
  proposedSolution: string;
  iftAnswers?: Record<string, string>;
  pdfFilename: string;
  pdfSize: number;
  hasPdf: boolean;
  pptxFilename?: string;
  pptxSize?: number;
  hasPptx?: boolean;
  submittedAt: string;
  updatedAt: string;
}

export interface TeamProfileResponse {
  team: RegisteredTeam;
  members: TeamMemberRecord[];
  submission: ProjectSubmissionRecord | null;
}

export interface TeamMemberInput {
  fullName: string;
  rollNumber: string;
  email: string;
  phone: string;
  department: string;
  roleInTeam: string;
}

export async function fetchTeamProfile(): Promise<TeamProfileResponse> {
  return apiFetch<TeamProfileResponse>('/api/team/profile');
}

export async function addTeamMember(input: TeamMemberInput): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/team/members', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateTeamMember(
  memberId: number,
  input: TeamMemberInput
): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/team/members/${memberId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteTeamMember(memberId: number): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/team/members/${memberId}`, {
    method: 'DELETE',
  });
}

export async function saveProjectSubmission(input: {
  psId: string;
  proposedSolution: string;
  iftAnswers?: Record<string, string>;
  pdfFilename?: string;
  pdfData?: string;
  pptxFilename?: string;
  pptxData?: string;
}): Promise<{ ok: boolean; updatedAt: string }> {
  return apiFetch<{ ok: boolean; updatedAt: string }>('/api/team/submission', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchSubmissionPdfBlob(teamId?: string): Promise<Blob> {
  const token = getAuthToken();
  const qs = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
  const res = await fetchWithLoadBalancer(`/api/team/submission/pdf${qs}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Unable to load uploaded PDF.');
  }
  return res.blob();
}

export interface PublicPptxSubmission {
  teamId: string;
  teamName: string;
  psId: string;
  psTitle: string;
  pptxFilename: string;
  pptxSize: number;
  updatedAt: string;
}

export async function fetchPublicPptxSubmissions(): Promise<PublicPptxSubmission[]> {
  const data = await apiFetch<{ items: PublicPptxSubmission[] }>('/api/public/submissions/pptx');
  return Array.isArray(data.items) ? data.items : [];
}

export interface TeamDetailsResponse {
  team: RegisteredTeam & {
    teamAttendance?: AttendanceStatus;
    leaderAttendance?: AttendanceStatus;
    attendanceUpdatedAt?: string;
    attendanceUpdatedBy?: string;
  };
  members: TeamMemberRecord[];
  submission: ProjectSubmissionRecord | null;
  problemStatement: ProblemStatementRecord | null;
}

export async function fetchTeamDetails(teamId: string): Promise<TeamDetailsResponse> {
  return apiFetch<TeamDetailsResponse>(`/api/teams/${encodeURIComponent(teamId)}/details`);
}

export interface AttendanceExportRow {
  teamId: string;
  individualName: string;
  individualGmail: string;
  mode: string;
  individualAttendanceStatus: 'Present' | 'Absent' | 'Unmarked';
}

export async function fetchAttendanceExportRows(): Promise<AttendanceExportRow[]> {
  const res = await apiFetch<{ rows: AttendanceExportRow[] }>('/api/teams/attendance/export');
  return Array.isArray(res.rows) ? res.rows : [];
}

export async function updateTeamShortlist(payload: {
  teamIds: string[];
  shortlisted: boolean;
  round?: string;
}): Promise<{
  ok: boolean;
  updatedCount: number;
  shortlisted: boolean;
  round: string;
  shortlistedAt: string;
  shortlistedBy: string;
}> {
  return apiFetch('/api/teams/shortlist', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateTeamAttendance(
  teamId: string,
  payload: {
    teamAttendance?: AttendanceStatus;
    leaderAttendance?: AttendanceStatus;
    memberAttendances?: Array<{ memberId: number; attendance: AttendanceStatus }>;
  }
): Promise<{
  ok: boolean;
  teamAttendance: AttendanceStatus;
  leaderAttendance: AttendanceStatus;
  attendanceUpdatedAt: string;
  attendanceUpdatedBy: string;
}> {
  return apiFetch(`/api/teams/${encodeURIComponent(teamId)}/attendance`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export interface AcademicOption {
  id: number;
  kind: 'COURSE' | 'DEPARTMENT' | 'TEAM_ROLE';
  value: string;
}

export async function fetchRegistrationOptions(): Promise<{
  courses: AcademicOption[];
  departments: AcademicOption[];
  teamRoles?: AcademicOption[];
}> {
  return apiFetch<{
    courses: AcademicOption[];
    departments: AcademicOption[];
    teamRoles?: AcademicOption[];
  }>('/api/registration-options');
}

export async function createRegistrationOption(
  kind: 'COURSE' | 'DEPARTMENT' | 'TEAM_ROLE',
  value: string
): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/admin/registration-options', {
    method: 'POST',
    body: JSON.stringify({ kind, value }),
  });
}

export async function updateRegistrationOption(id: number, value: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/registration-options/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ value }),
  });
}

export async function deleteRegistrationOption(id: number): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/registration-options/${id}`, {
    method: 'DELETE',
  });
}

export interface OfficialIdeaPptInfo {
  available: boolean;
  filename?: string;
  fileSize?: number;
  uploadedByEmail?: string;
  updatedAt?: string;
}

export async function fetchOfficialIdeaPptInfo(): Promise<OfficialIdeaPptInfo> {
  return apiFetch<OfficialIdeaPptInfo>('/api/public/idea-ppt');
}

export async function uploadOfficialIdeaPpt(
  filename: string,
  fileData: string
): Promise<{ ok: boolean; filename: string; fileSize: number; updatedAt: string }> {
  return apiFetch<{ ok: boolean; filename: string; fileSize: number; updatedAt: string }>(
    '/api/admin/idea-ppt',
    {
      method: 'POST',
      body: JSON.stringify({ filename, fileData }),
    }
  );
}

export async function deleteOfficialIdeaPpt(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/admin/idea-ppt', {
    method: 'DELETE',
  });
}

export async function fetchOfficialGuidelinesInfo(): Promise<OfficialIdeaPptInfo> {
  return apiFetch<OfficialIdeaPptInfo>('/api/public/guidelines');
}

export async function uploadOfficialGuidelines(
  filename: string,
  fileData: string
): Promise<{ ok: boolean; filename: string; fileSize: number; updatedAt: string }> {
  return apiFetch<{ ok: boolean; filename: string; fileSize: number; updatedAt: string }>(
    '/api/admin/guidelines',
    {
      method: 'POST',
      body: JSON.stringify({ filename, fileData }),
    }
  );
}

export async function deleteOfficialGuidelines(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/admin/guidelines', {
    method: 'DELETE',
  });
}

export interface GuidelinesPageContent {
  title: string;
  subtitle: string;
  normsBadge: string;
  quickStats: Array<{ value: string; label: string }>;
  sections: Array<{
    id: string;
    title: string;
    description: string;
    checkpoints: string[];
  }>;
}

export interface IdeaPptPageContent {
  title: string;
  subtitle: string;
  templateBadge: string;
  slides: Array<{
    slideNumber: string;
    title: string;
    purpose: string;
  }>;
  rules: Array<{
    title: string;
    desc: string;
  }>;
}

export interface HeroPulseItem {
  id: string;
  date: string;
  title: string;
  tag: 'Urgent' | 'New' | 'Update' | 'Deadline';
  href?: string;
}

export interface HeroPulseContent {
  eyebrow: string;
  heading: string;
  statusBadge: string;
  countdownLabel: string;
  countdownTargetIso: string;
  countdownDateLabel: string;
  items: HeroPulseItem[];
}

import type { SpocInfo, TeamMember } from '../types/hackathon';

export type RegistrationStatus = 'UPCOMING' | 'OPEN' | 'CLOSED';

export interface RegistrationSettingsContent {
  status: RegistrationStatus;
  note?: string;
}

export type AttendanceWindowStatus = 'UPCOMING' | 'OPEN' | 'CLOSED';

export interface AttendanceSettingsContent {
  status: AttendanceWindowStatus;
}

export type SiteContentKey =
  | 'GUIDELINES_PAGE'
  | 'IDEA_PPT_PAGE'
  | 'SPOC_DIRECTORY'
  | 'IMPLEMENTATION_TEAM'
  | 'HERO_PULSE'
  | 'REGISTRATION_SETTINGS'
  | 'ATTENDANCE_SETTINGS';

export async function fetchSiteContent<T>(
  key: SiteContentKey
): Promise<{ found: boolean; content?: T; updatedAt?: string }> {
  return apiFetch<{ found: boolean; content?: T; updatedAt?: string }>(
    `/api/public/site-content?key=${key}`
  );
}

export async function saveSiteContent(
  key: SiteContentKey,
  content:
    | GuidelinesPageContent
    | IdeaPptPageContent
    | SpocInfo[]
    | TeamMember[]
    | HeroPulseContent
    | RegistrationSettingsContent
    | AttendanceSettingsContent
): Promise<{ ok: boolean; updatedAt: string }> {
  return apiFetch<{ ok: boolean; updatedAt: string }>('/api/admin/site-content', {
    method: 'POST',
    body: JSON.stringify({ key, content }),
  });
}

export interface InquiryRecord {
  id: number;
  ticketId: string;
  name: string;
  email: string;
  senderRole: string;
  topic: string;
  message: string;
  status: 'OPEN' | 'RESOLVED';
  createdAt: string;
}

export async function submitPublicInquiry(input: {
  name: string;
  email: string;
  role: string;
  topic: string;
  message: string;
}): Promise<{ ok: boolean; ticketId: string; createdAt: string }> {
  return apiFetch<{ ok: boolean; ticketId: string; createdAt: string }>('/api/public/inquiries', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchAdminInquiries(): Promise<InquiryRecord[]> {
  const data = await apiFetch<{ inquiries: InquiryRecord[] }>('/api/admin/inquiries');
  return Array.isArray(data.inquiries) ? data.inquiries : [];
}

export async function updateInquiryStatus(
  id: number,
  status: 'OPEN' | 'RESOLVED'
): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/inquiries/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteInquiry(id: number): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/admin/inquiries/${id}`, {
    method: 'DELETE',
  });
}

export interface UtmSummaryRow {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  targetPage: string;
  clicks: number;
  lastHitAt: string;
}

export interface UtmTrackingEvent {
  id: number;
  nonce: string;
  targetPage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmContent: string;
  referrer: string;
  createdAt: string;
}

export interface UtmStatsResponse {
  totalClicks: number;
  summary: UtmSummaryRow[];
  recentEvents: UtmTrackingEvent[];
}

export async function trackEncryptedUtmUrl(token: string): Promise<{
  valid: boolean;
  targetPage: string;
  utm: {
    source: string;
    medium: string;
    campaign: string;
    term: string;
    content: string;
  };
}> {
  return apiFetch('/api/public/utm/track', {
    method: 'POST',
    body: JSON.stringify({
      token,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
    }),
  });
}

export async function generateEncryptedUtmUrl(input: {
  targetPage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm?: string;
  utmContent?: string;
  expiresInDays?: number;
  baseUrl?: string;
}): Promise<{
  token: string;
  url: string;
  targetPage: string;
  utm: {
    source: string;
    medium: string;
    campaign: string;
    term: string;
    content: string;
  };
}> {
  return apiFetch('/api/admin/utm/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchUtmTrackingStats(): Promise<UtmStatsResponse> {
  return apiFetch('/api/admin/utm/stats');
}
